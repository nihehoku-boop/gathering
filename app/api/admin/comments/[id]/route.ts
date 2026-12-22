import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/admin-guard'

/**
 * { action: "approve" } shows a held or reported comment and closes its reports,
 * { action: "hide" } takes it down for everyone but keeps it here.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin()
  if ('response' in guard) return guard.response
  const { id } = await params
  const { action } = (await request.json().catch(() => ({}))) as { action?: unknown }
  if (action !== 'approve' && action !== 'hide') return NextResponse.json({ error: 'action' }, { status: 400 })
  const comment = await prisma.blogComment.findUnique({ where: { id }, select: { status: true } })
  if (!comment || comment.status === 'deleted') return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await prisma.blogComment.update({ where: { id }, data: { status: action === 'approve' ? 'visible' : 'hidden', heldReason: null } })
  await prisma.blogCommentReport.updateMany({ where: { commentId: id, resolvedAt: null }, data: { resolvedAt: new Date() } })
  return NextResponse.json({ ok: true })
}

/** Deletes a comment and its replies for good */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin()
  if ('response' in guard) return guard.response
  const { id } = await params
  await prisma.blogComment.delete({ where: { id } }).catch(() => null)
  return NextResponse.json({ ok: true })
}
