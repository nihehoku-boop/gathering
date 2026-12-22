import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { abandonedAccountsWhere, requireAdmin } from '@/lib/admin-guard'

const SORTS = {
  newest: { createdAt: 'desc' },
  oldest: { createdAt: 'asc' },
  name: { name: 'asc' },
  email: { email: 'asc' },
  collections: { collections: { _count: 'desc' } },
} as const
type Sort = keyof typeof SORTS

const FILTERS = {
  all: {},
  admins: { isAdmin: true },
  verifiedBadge: { isVerified: true },
  emailConfirmed: { emailVerified: { not: null } },
  emailUnconfirmed: { emailVerified: null },
  collectors: { collections: { some: {} } },
  empty: { collections: { none: {} } },
  private: { isPrivate: true },
} as const
type Filter = keyof typeof FILTERS | 'abandoned'

/** GET /api/admin/users?search=&sort=&filter=&page= */
export async function GET(request: NextRequest) {
  const auth = await requireAdmin()
  if ('response' in auth) return auth.response

  const url = new URL(request.url)
  const search = (url.searchParams.get('search') || '').trim()
  const sort = (url.searchParams.get('sort') || 'newest') as Sort
  const filter = (url.searchParams.get('filter') || 'all') as Filter
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1') || 1)
  const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get('limit') || '50') || 50))

  const where: Record<string, unknown> = filter === 'abandoned' ? abandonedAccountsWhere() : { ...(FILTERS[filter as keyof typeof FILTERS] ?? {}) }
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
    ]
  }

  try {
    // One query at a time: each instance has a single database connection
    const total = await prisma.user.count({ where })
    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        isAdmin: true,
        isVerified: true,
        isPrivate: true,
        emailVerified: true,
        createdAt: true,
        _count: { select: { collections: true, communityCollections: true } },
      },
      orderBy: [SORTS[sort] ?? SORTS.newest, { id: 'asc' }] as never,
      skip: (page - 1) * limit,
      take: limit,
    })
    const abandoned = await prisma.user.count({ where: abandonedAccountsWhere() })
    return NextResponse.json({ users, abandoned, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
  } catch (error) {
    console.error('Error fetching users:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
