import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { currentAchievements, parseAchievements } from '@/lib/achievements'
import { normalizeProfileTheme } from '@/lib/profile-theme'

const SHOWN_COLLECTIONS = 6

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> | { userId: string } }
) {
  try {
    const resolvedParams = await Promise.resolve(params)
    const user = await prisma.user.findUnique({
      where: { id: resolvedParams.userId },
      select: {
        id: true,
        name: true,
        image: true,
        isPrivate: true,
        isVerified: true,
        badge: true,
        bio: true,
        bannerImage: true,
        profileTheme: true,
        achievements: true,
        createdAt: true,
      },
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Private profiles show only a name
    if (user.isPrivate) {
      return NextResponse.json({
        id: user.id,
        name: user.name || 'Collector',
        isPrivate: true,
      })
    }

    const theme = normalizeProfileTheme(user.profileTheme)

    // Totals cover every collection, not just the ones shown
    const [collections, totals, owned] = await Promise.all([
      prisma.collection.findMany({
        where: { userId: user.id },
        select: {
          id: true,
          name: true,
          category: true,
          coverImage: true,
          tags: true,
          isPublic: true,
          shareToken: true,
          updatedAt: true,
        },
      }),
      prisma.item.groupBy({
        by: ['collectionId'],
        where: { collection: { userId: user.id } },
        _count: { id: true },
      }),
      prisma.item.groupBy({
        by: ['collectionId'],
        where: { collection: { userId: user.id }, isOwned: true },
        _count: { id: true },
      }),
    ])

    const totalMap = new Map<string, number>(totals.map((t: { collectionId: string; _count: { id: number } }) => [t.collectionId, t._count.id]))
    const ownedMap = new Map<string, number>(owned.map((t: { collectionId: string; _count: { id: number } }) => [t.collectionId, t._count.id]))

    type Row = (typeof collections)[number]
    const withStats = collections.map((c: Row) => {
      const totalItems = totalMap.get(c.id) || 0
      const ownedItems = ownedMap.get(c.id) || 0
      return {
        id: c.id,
        name: c.name,
        category: c.category,
        coverImage: c.coverImage,
        tags: c.tags,
        totalItems,
        ownedItems,
        progress: totalItems > 0 ? Math.round((ownedItems / totalItems) * 100) : 0,
        // Visitors can only open collections the owner shared by link
        shareUrl: c.isPublic && c.shareToken ? `/collections/share/${c.shareToken}` : null,
        updatedAt: c.updatedAt,
      }
    })

    // Showcase picks first, in the owner's order, then the biggest shelves
    const picked = theme.showcase
      .map((id) => withStats.find((c: { id: string }) => c.id === id))
      .filter((c): c is (typeof withStats)[number] => Boolean(c))
    const rest = withStats
      .filter((c: { id: string }) => !theme.showcase.includes(c.id))
      .sort((a: { ownedItems: number }, b: { ownedItems: number }) => b.ownedItems - a.ownedItems)
    const topCollections = [...picked, ...rest].slice(0, SHOWN_COLLECTIONS).map((c) => ({
      ...c,
      isShowcase: theme.showcase.includes(c.id),
    }))

    const totalItems = withStats.reduce((sum: number, c: { totalItems: number }) => sum + c.totalItems, 0)
    const totalOwnedItems = withStats.reduce((sum: number, c: { ownedItems: number }) => sum + c.ownedItems, 0)

    const response = NextResponse.json({
      id: user.id,
      name: user.name || 'Collector',
      image: user.image,
      isVerified: user.isVerified,
      badge: user.badge,
      bio: user.bio,
      bannerImage: user.bannerImage,
      profileTheme: theme,
      memberSince: user.createdAt,
      achievementsCount: currentAchievements(parseAchievements(user.achievements || '[]')).length,
      achievements: currentAchievements(parseAchievements(user.achievements || '[]')),
      topCollections,
      totalCollections: withStats.length,
      completedCollections: withStats.filter((c: { totalItems: number; progress: number }) => c.totalItems > 0 && c.progress === 100).length,
      totalItems,
      totalOwnedItems,
    })
    // Short shared cache so edits show up within a minute
    response.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300')
    return response
  } catch (error) {
    logger.error('Error fetching public profile:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
