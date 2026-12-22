import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { prisma } from '@/lib/prisma'
import { notifyAdmins } from '@/lib/blog-comments'

/** Reports a comment to the admins: { reason? }. Once per reader and comment. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const comment = await prisma.blogComment.findFirst({ where: { id, status: 'visible' }, select: { id: true, authorId: true, body: true, post: { select: { title: true } } } })
  if (!comment) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (comment.authorId === session.user.id) return NextResponse.json({ error: 'own' }, { status: 400 })
  const payload = (await request.json().catch(() => ({}))) as { reason?: unknown }
  const reason = typeof payload.reason === 'string' ? payload.reason.trim().slice(0, 300) || null : null
  const existing = await prisma.blogCommentReport.findUnique({ where: { commentId_reporterId: { commentId: id, reporterId: session.user.id } }, select: { id: true } })
  if (existing) return NextResponse.json({ ok: true })
  await prisma.blogCommentReport.create({ data: { commentId: id, reporterId: session.user.id, reason } })
  await notifyAdmins('Kommentar gemeldet', `${comment.post.title}: ${comment.body}`, '/admin?tab=comments').catch(() => {})
  return NextResponse.json({ ok: true }, { status: 201 })
}
