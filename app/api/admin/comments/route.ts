import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/admin-guard'

/**
 * Comments for the admin tab. ?filter=review (default): held back by the
 * filter or reported and not yet looked at; ?filter=all: the newest 200.
 */
export async function GET(request: Request) {
  const guard = await requireAdmin()
  if ('response' in guard) return guard.response
  const filter = new URL(request.url).searchParams.get('filter') === 'all' ? 'all' : 'review'
  const where =
    filter === 'review'
      ? { OR: [{ status: 'held' }, { status: 'visible', reports: { some: { resolvedAt: null } } }] }
      : { status: { not: 'deleted' } }
  const comments = await prisma.blogComment.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 200,
    select: {
      id: true,
      body: true,
      status: true,
      heldReason: true,
      parentId: true,
      createdAt: true,
      editedAt: true,
      author: { select: { id: true, name: true, email: true } },
      post: { select: { title: true, slug: true } },
      reports: { where: { resolvedAt: null }, select: { reason: true, createdAt: true } },
    },
  })
  const waiting = await prisma.blogComment.count({ where: { OR: [{ status: 'held' }, { status: 'visible', reports: { some: { resolvedAt: null } } }] } })
  return NextResponse.json({ comments, waiting })
}
