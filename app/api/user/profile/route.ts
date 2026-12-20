import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from "@/lib/auth-config"
import { prisma } from '@/lib/prisma'
import { serverCache, cacheKeys } from '@/lib/server-cache'
import { z } from 'zod'
import { sanitizeText, sanitizeUrl } from '@/lib/sanitize'
import { ACCENT_COLORS, normalizeAccent } from '@/lib/accent'
import { isBadgeAvailable } from '@/lib/badges'
import { parseAchievements } from '@/lib/achievements'
import { normalizeProfileTheme } from '@/lib/profile-theme'
import { withRateLimit } from '@/lib/rate-limit-middleware'
import { rateLimitConfigs } from '@/lib/rate-limit'

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Try cache first
    const cacheKey = cacheKeys.userProfile(session.user.id)
    const cached = serverCache.get(cacheKey)
    if (cached) {
      const response = NextResponse.json(cached)
      response.headers.set('Cache-Control', 'private, s-maxage=60, stale-while-revalidate=120')
      return response
    }

    // Fetch user and items count in parallel (2 queries → 2 parallel queries)
    const [user, itemsCount] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.user.id },
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          isPrivate: true,
          badge: true,
          accentColor: true,
          themeMode: true,
          bio: true,
          bannerImage: true,
          profileTheme: true,
          spotlightCollectionId: true,
          enableGoldenAccents: true,
          autoRemoveFromWishlist: true,
          notifyNewVolumes: true,
          emailNewVolumes: true,
          createdAt: true,
          _count: {
            select: {
              collections: true,
            },
          },
        },
      }),
      prisma.item.count({
        where: {
          collection: {
            userId: session.user.id,
          },
        },
      }),
    ])

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }

    const result = {
      ...user,
      collectionsCount: user._count.collections,
      itemsCount,
    }

    // Cache for 60 seconds
    serverCache.set(cacheKey, result, 60 * 1000)

    const response = NextResponse.json(result)
    response.headers.set('Cache-Control', 'private, s-maxage=60, stale-while-revalidate=120')
    return response
  } catch (error) {
    console.error('Error fetching profile:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

const imageUrl = z.string().max(2048).nullable().optional()

const profilePatchSchema = z
  .object({
    name: z.string().max(50).nullable().optional(),
    isPrivate: z.boolean().optional(),
    badge: z.string().max(80).nullable().optional(),
    accentColor: z.string().max(16).nullable().optional(),
    themeMode: z.enum(['light', 'dark']).optional(),
    bio: z.string().max(300).nullable().optional(),
    bannerImage: imageUrl,
    profileImage: imageUrl,
    profileTheme: z.union([z.string().max(4000), z.record(z.string(), z.any())]).optional(),
    spotlightCollectionId: z.string().max(64).nullable().optional(),
    enableGoldenAccents: z.boolean().optional(),
    autoRemoveFromWishlist: z.boolean().optional(),
    notifyNewVolumes: z.boolean().optional(),
    emailNewVolumes: z.boolean().optional(),
  })
  .strict()

const userSelect = {
  id: true,
  name: true,
  email: true,
  image: true,
  isPrivate: true,
  badge: true,
  accentColor: true,
  themeMode: true,
  bio: true,
  bannerImage: true,
  profileTheme: true,
  spotlightCollectionId: true,
  enableGoldenAccents: true,
  autoRemoveFromWishlist: true,
  notifyNewVolumes: true,
  emailNewVolumes: true,
} as const

async function updateProfileHandler(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const userId = session.user.id

    const parsed = profilePatchSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      const field = issue?.path?.[0] ? String(issue.path[0]) : 'request'
      return NextResponse.json({ error: `Check the ${field} field: ${issue?.message || 'invalid value'}` }, { status: 400 })
    }
    const body = parsed.data
    const data: Record<string, unknown> = {}

    if (body.name !== undefined) {
      const name = body.name ? sanitizeText(body.name, 50).trim() : ''
      data.name = name || null
    }
    if (body.bio !== undefined) {
      const bio = body.bio ? sanitizeText(body.bio, 300).trim() : ''
      data.bio = bio || null
    }
    if (body.isPrivate !== undefined) data.isPrivate = body.isPrivate
    if (body.themeMode !== undefined) data.themeMode = body.themeMode
    if (body.enableGoldenAccents !== undefined) data.enableGoldenAccents = body.enableGoldenAccents
    if (body.autoRemoveFromWishlist !== undefined) data.autoRemoveFromWishlist = body.autoRemoveFromWishlist
    if (body.notifyNewVolumes !== undefined) data.notifyNewVolumes = body.notifyNewVolumes
    if (body.emailNewVolumes !== undefined) data.emailNewVolumes = body.emailNewVolumes

    if (body.accentColor !== undefined) {
      const accent = normalizeAccent(body.accentColor)
      if (body.accentColor && !ACCENT_COLORS.some((c) => c.value === body.accentColor!.toUpperCase())) {
        return NextResponse.json({ error: 'Pick one of the offered accent colours' }, { status: 400 })
      }
      data.accentColor = accent
    }

    for (const [key, column] of [['bannerImage', 'bannerImage'], ['profileImage', 'image']] as const) {
      const value = body[key]
      if (value === undefined) continue
      if (!value) {
        data[column] = null
        continue
      }
      const clean = sanitizeUrl(value)
      if (!clean) return NextResponse.json({ error: 'Images must be uploaded files or https links' }, { status: 400 })
      data[column] = clean
    }

    if (body.badge !== undefined) {
      if (!body.badge) {
        data.badge = null
      } else {
        const owner = await prisma.user.findUnique({ where: { id: userId }, select: { achievements: true } })
        if (!isBadgeAvailable(body.badge, parseAchievements(owner?.achievements || '[]'))) {
          return NextResponse.json({ error: 'Unlock the achievement first to use this badge' }, { status: 403 })
        }
        data.badge = body.badge
      }
    }

    // Collections referenced from settings or the profile must belong to this user
    const theme = body.profileTheme !== undefined ? normalizeProfileTheme(body.profileTheme) : null
    const referenced = [...(theme?.showcase || []), ...(body.spotlightCollectionId ? [body.spotlightCollectionId] : [])]
    if (referenced.length > 0) {
      const owned = await prisma.collection.findMany({
        where: { id: { in: referenced }, userId },
        select: { id: true },
      })
      const ownedIds = new Set(owned.map((c: { id: string }) => c.id))
      if (body.spotlightCollectionId && !ownedIds.has(body.spotlightCollectionId)) {
        return NextResponse.json({ error: 'That collection was not found' }, { status: 404 })
      }
      if (theme) theme.showcase = theme.showcase.filter((id) => ownedIds.has(id))
    }
    if (theme) data.profileTheme = JSON.stringify(theme)
    if (body.spotlightCollectionId !== undefined) data.spotlightCollectionId = body.spotlightCollectionId || null

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data,
      select: userSelect,
    })

    const { invalidateUserCache } = await import('@/lib/user-cache')
    invalidateUserCache(userId)
    serverCache.delete(cacheKeys.userProfile(userId))

    return NextResponse.json(updatedUser)
  } catch (error) {
    console.error('Error updating profile:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export const PATCH = withRateLimit(updateProfileHandler, rateLimitConfigs.write, async () => {
  const session = await getServerSession(authOptions)
  return session?.user?.id
})
