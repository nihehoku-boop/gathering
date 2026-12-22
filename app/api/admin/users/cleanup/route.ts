import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { abandonedAccountsWhere, requireAdmin } from '@/lib/admin-guard'
import { logger } from '@/lib/logger'

/**
 * POST /api/admin/users/cleanup { expected: number }
 * Deletes abandoned accounts (see abandonedAccountsWhere). The client sends the count it
 * showed in the confirmation; if the number changed in the meantime nothing is deleted.
 */
export async function POST(request: NextRequest) {
  const auth = await requireAdmin()
  if ('response' in auth) return auth.response
  const body = await request.json().catch(() => ({}))

  const ids = (await prisma.user.findMany({ where: abandonedAccountsWhere(), select: { id: true } })).map((u: { id: string }) => u.id)
  if (typeof body?.expected !== 'number' || body.expected !== ids.length) {
    return NextResponse.json({ error: 'The number of accounts changed, reload and try again', count: ids.length }, { status: 409 })
  }
  if (!ids.length) return NextResponse.json({ deleted: 0 })

  await prisma.verificationToken.deleteMany({
    where: { identifier: { in: ids.flatMap((id: string) => [`email-verification:${id}`, `password-reset:${id}`]) } },
  })
  const { count } = await prisma.user.deleteMany({ where: { id: { in: ids }, ...abandonedAccountsWhere() } })
  logger.info(`[Admin] ${count} abandoned accounts deleted by ${auth.adminId}`)
  return NextResponse.json({ deleted: count })
}
