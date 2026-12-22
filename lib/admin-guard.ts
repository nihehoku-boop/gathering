import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { prisma } from '@/lib/prisma'

/**
 * For admin API routes: returns the admin's id, or a 401/403 response.
 * Reads isAdmin from the database, not the session, so a revoked admin loses access at once.
 */
export async function requireAdmin(): Promise<{ adminId: string } | { response: NextResponse }> {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { isAdmin: true } })
  if (!user?.isAdmin) return { response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  return { adminId: session.user.id }
}

/**
 * Accounts nobody uses: e-mail never confirmed, older than 30 days, nothing collected, no lists
 * shared, nothing on a wishlist, not an admin. The admin cleanup deletes exactly these.
 */
export function abandonedAccountsWhere() {
  return {
    isAdmin: false,
    emailVerified: null,
    createdAt: { lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
    collections: { none: {} },
    communityCollections: { none: {} },
    wishlists: { none: { items: { some: {} } } },
  }
}
