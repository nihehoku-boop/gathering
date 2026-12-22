import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { prisma } from '@/lib/prisma'
import { PER_HOUR, cleanBody, editableUntil, holdReason, notifyAdmins, type CommentView } from '@/lib/blog-comments'

type Row = {
  id: string
  parentId: string | null
  authorId: string
  body: string
  status: string
  createdAt: Date
  editedAt: Date | null
  author: { name: string | null; image: string | null; isAdmin: boolean }
}

async function findPost(slug: string) {
  return prisma.blogPost.findFirst({
    where: { slug, published: true, publishedAt: { not: null } },
    select: { id: true, slug: true, title: true, allowComments: true, authorId: true },
  })
}

/** The comments on a post, oldest first, replies under their comment. Held comments only for their author. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = await findPost(slug)
  if (!post) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const session = await getServerSession(authOptions)
  const me = session?.user?.id ?? null

  const rows = (await prisma.blogComment.findMany({
    where: {
      postId: post.id,
      OR: [{ status: { in: ['visible', 'deleted'] } }, ...(me ? [{ status: 'held', authorId: me }] : [])],
    },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      parentId: true,
      authorId: true,
      body: true,
      status: true,
      createdAt: true,
      editedAt: true,
      author: { select: { name: true, image: true, isAdmin: true } },
    },
  })) as Row[]

  const now = Date.now()
  const view = (r: Row): CommentView => {
    const deleted = r.status === 'deleted'
    const mine = !deleted && r.authorId === me
    const until = editableUntil(r.createdAt)
    return {
      id: r.id,
      body: deleted ? '' : r.body,
      status: r.status as CommentView['status'],
      createdAt: r.createdAt.toISOString(),
      editedAt: r.editedAt?.toISOString() ?? null,
      author: deleted ? null : r.author,
      mine,
      editableUntil: mine && until.getTime() > now ? until.toISOString() : null,
      replies: [],
    }
  }
  const top = new Map<string, CommentView>()
  for (const r of rows) if (!r.parentId) top.set(r.id, view(r))
  for (const r of rows) if (r.parentId) top.get(r.parentId)?.replies.push(view(r))
  // A deleted comment stays only as long as it holds replies
  const comments = [...top.values()].filter((c) => c.status !== 'deleted' || c.replies.length > 0)

  return NextResponse.json(
    { allowComments: post.allowComments, signedIn: !!me, comments },
    { headers: { 'Cache-Control': 'private, no-store' } }
  )
}

/** Writes a comment or a reply: { body, parentId? } */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { slug } = await params
  const post = await findPost(slug)
  if (!post) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (!post.allowComments) return NextResponse.json({ error: 'closed' }, { status: 403 })

  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { id: true, name: true, emailVerified: true, isAdmin: true } })
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!user.emailVerified && !user.isAdmin) return NextResponse.json({ error: 'unconfirmed' }, { status: 403 })

  const payload = (await request.json().catch(() => ({}))) as { body?: unknown; parentId?: unknown }
  const body = cleanBody(payload.body)
  if (!body) return NextResponse.json({ error: 'length' }, { status: 400 })

  let parent: { id: string; authorId: string } | null = null
  if (typeof payload.parentId === 'string') {
    // Replies go to a top-level comment of the same post that others can see
    parent = await prisma.blogComment.findFirst({
      where: { id: payload.parentId, postId: post.id, parentId: null, status: 'visible' },
      select: { id: true, authorId: true },
    })
    if (!parent) return NextResponse.json({ error: 'parent' }, { status: 400 })
  }

  if (!user.isAdmin) {
    const lastHour = await prisma.blogComment.count({ where: { authorId: user.id, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } } })
    if (lastHour >= PER_HOUR) return NextResponse.json({ error: 'rate' }, { status: 429 })
  }

  const reason = user.isAdmin ? null : holdReason(body)
  const comment = await prisma.blogComment.create({
    data: { postId: post.id, authorId: user.id, parentId: parent?.id ?? null, body, status: reason ? 'held' : 'visible', heldReason: reason },
    select: { id: true },
  })

  const link = `/blog/${post.slug}#c-${comment.id}`
  try {
    if (reason) await notifyAdmins('Kommentar wartet auf Freigabe', `${post.title}: ${body}`, '/admin?tab=comments')
    else if (parent && parent.authorId !== user.id)
      await prisma.notification.create({
        data: { userId: parent.authorId, type: 'comment-reply', title: `${user.name || 'Jemand'} hat auf deinen Kommentar geantwortet`, body: body.slice(0, 140), link },
      })
  } catch (e) {
    console.error('Comment notification failed', e)
  }

  return NextResponse.json({ id: comment.id, held: !!reason }, { status: 201 })
}
