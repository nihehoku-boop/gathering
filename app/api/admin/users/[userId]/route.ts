import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/admin-guard'
import { logger } from '@/lib/logger'

/**
 * DELETE /api/admin/users/[userId]: deletes an account and everything in it.
 * Admin accounts (including your own) cannot be deleted here.
 */
export async function DELETE(_request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const auth = await requireAdmin()
  if ('response' in auth) return auth.response
  const { userId } = await params

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, isAdmin: true } })
  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (user.isAdmin || user.id === auth.adminId) {
    return NextResponse.json({ error: 'Admin accounts cannot be deleted here' }, { status: 400 })
  }

  await prisma.verificationToken.deleteMany({
    where: { OR: [{ identifier: `email-verification:${userId}` }, { identifier: `password-reset:${userId}` }] },
  })
  // Collections, items, wishlists, lists and votes go with the account (onDelete: Cascade);
  // an open session ends within five minutes because the user no longer exists
  await prisma.user.delete({ where: { id: userId } })
  logger.info(`[Admin] account ${userId} deleted by ${auth.adminId}`)
  return NextResponse.json({ ok: true })
}
