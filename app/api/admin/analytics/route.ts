import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/admin-guard'
import { logger } from '@/lib/logger'

const DAY = 24 * 60 * 60 * 1000
const PERIODS: Record<string, number | null> = { '7d': 7, '30d': 30, '90d': 90, all: null }

/**
 * GET /api/admin/analytics?period=30d
 * Aggregated numbers only, no personal data. Queries run one after another because each
 * server instance has a single database connection.
 */
export async function GET(request: NextRequest) {
  const auth = await requireAdmin()
  if ('response' in auth) return auth.response

  const period = new URL(request.url).searchParams.get('period') ?? '30d'
  const days = PERIODS[period] === undefined ? 30 : PERIODS[period]
  const since = days ? new Date(Date.now() - days * DAY) : new Date(0)

  try {
    const users = await prisma.user.count()
    const newUsers = await prisma.user.count({ where: { createdAt: { gte: since } } })
    const confirmedUsers = await prisma.user.count({ where: { emailVerified: { not: null } } })
    const collectors = await prisma.user.count({ where: { collections: { some: {} } } })
    const collections = await prisma.collection.count()
    const newCollections = await prisma.collection.count({ where: { createdAt: { gte: since } } })
    const items = await prisma.item.count()
    const ownedItems = await prisma.item.count({ where: { isOwned: true } })
    const wishlistItems = await prisma.wishlistItem.count()
    const communityLists = await prisma.communityCollection.count({ where: { isHidden: false } })
    const openReports = await prisma.contentReport.count({ where: { status: 'pending' } })

    // Sign-ups per week for the last twelve weeks, oldest first
    const recent = (await prisma.user.findMany({
      where: { createdAt: { gte: new Date(Date.now() - 12 * 7 * DAY) } },
      select: { createdAt: true },
    })) as { createdAt: Date }[]
    const weeks = Array.from({ length: 12 }, (_, i) => {
      const end = Date.now() - (11 - i) * 7 * DAY
      const start = end - 7 * DAY
      return {
        week: new Date(start).toISOString().slice(0, 10),
        count: recent.filter((u) => u.createdAt.getTime() >= start && u.createdAt.getTime() < end).length,
      }
    })

    // Ready-made lists people actually use
    const usage = (await prisma.collection.groupBy({
      by: ['recommendedCollectionId'],
      where: { recommendedCollectionId: { not: null } },
      _count: { _all: true },
      orderBy: { _count: { recommendedCollectionId: 'desc' } },
      take: 8,
    })) as { recommendedCollectionId: string; _count: { _all: number } }[]
    const names = (await prisma.recommendedCollection.findMany({
      where: { id: { in: usage.map((u) => u.recommendedCollectionId) } },
      select: { id: true, name: true },
    })) as { id: string; name: string }[]
    const topLists = usage.map((u) => ({
      name: names.find((n) => n.id === u.recommendedCollectionId)?.name ?? 'Gelöschte Liste',
      users: u._count._all,
    }))

    return NextResponse.json({
      period,
      overview: {
        users,
        newUsers,
        confirmedUsers,
        collectors,
        collections,
        newCollections,
        items,
        ownedItems,
        wishlistItems,
        communityLists,
        openReports,
      },
      weeks,
      topLists,
    })
  } catch (error) {
    logger.error('Error fetching analytics:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
