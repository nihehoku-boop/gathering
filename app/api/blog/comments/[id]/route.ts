import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { prisma } from '@/lib/prisma'
import { cleanBody, editableUntil, holdReason, notifyAdmins } from '@/lib/blog-comments'

/** Edits your own comment within 15 minutes: { body } */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const comment = await prisma.blogComment.findUnique({ where: { id }, select: { authorId: true, status: true, createdAt: true, post: { select: { title: true } } } })
  if (!comment || comment.authorId !== session.user.id || comment.status === 'deleted' || comment.status === 'hidden')
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (editableUntil(comment.createdAt).getTime() < Date.now()) return NextResponse.json({ error: 'too-late' }, { status: 403 })

  const payload = (await request.json().catch(() => ({}))) as { body?: unknown }
  const body = cleanBody(payload.body)
  if (!body) return NextResponse.json({ error: 'length' }, { status: 400 })
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { isAdmin: true } })
  const reason = user?.isAdmin ? null : holdReason(body)
  // An edit can bring a comment under the filter, never out of it
  const status = reason || comment.status === 'held' ? 'held' : 'visible'
  await prisma.blogComment.update({ where: { id }, data: { body, editedAt: new Date(), status, heldReason: reason ?? undefined } })
  if (reason && comment.status !== 'held') await notifyAdmins('Kommentar wartet auf Freigabe', `${comment.post.title}: ${body}`, '/admin?tab=comments').catch(() => {})
  return NextResponse.json({ ok: true, held: status === 'held' })
}

/** Deletes your own comment. One with replies stays as "deleted" so the replies keep their place. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const comment = await prisma.blogComment.findUnique({ where: { id }, select: { authorId: true, _count: { select: { replies: true } } } })
  if (!comment || comment.authorId !== session.user.id) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (comment._count.replies > 0) await prisma.blogComment.update({ where: { id }, data: { status: 'deleted', body: '', heldReason: null } })
  else await prisma.blogComment.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
