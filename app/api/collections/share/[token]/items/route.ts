import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { serverCache, cacheKeys } from '@/lib/server-cache'
import { withRateLimit } from '@/lib/rate-limit-middleware'
import { rateLimitConfigs } from '@/lib/rate-limit'
import { chosenCoverOf, chosenTitleOf } from '@/lib/variant-covers'

/**
 * One page of a shared collection's items, for visitors. Works like the
 * owner's items route, with only what the shared page shows: no notes,
 * condition, ratings or dates, and the search looks at names and numbers only.
 */
const ORDER: Record<string, Array<Record<string, 'asc' | 'desc'>>> = {
  'number-asc': [{ number: 'asc' }, { name: 'asc' }],
  'number-desc': [{ number: 'desc' }, { name: 'desc' }],
  'name-asc': [{ name: 'asc' }],
  'name-desc': [{ name: 'desc' }],
  owned: [{ isOwned: 'desc' }, { number: 'asc' }, { name: 'asc' }],
  'not-owned': [{ isOwned: 'asc' }, { number: 'asc' }, { name: 'asc' }],
}

/** The cover and title the owner picked for their copy, without the rest of their fields */
function shown(name: string, image: string | null, customFields: string | null): { name: string; image: string | null } {
  try {
    const fields = customFields ? JSON.parse(customFields) : null
    return { name: chosenTitleOf(fields) ?? name, image: chosenCoverOf(fields) ?? image }
  } catch {
    return { name, image }
  }
}

async function handler(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params
    const url = new URL(request.url)
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1') || 1)
    const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get('limit') || '60') || 60))
    const sortParam = url.searchParams.get('sortBy') || 'number-asc'
    const sortBy = ORDER[sortParam] ? sortParam : 'number-asc'
    const statusParam = url.searchParams.get('status')
    const status = statusParam === 'owned' || statusParam === 'missing' ? statusParam : 'all'
    const query = (url.searchParams.get('q') || '').trim().slice(0, 100)

    // Checked on every request, so turning sharing off takes effect at once
    const collection = await prisma.collection.findUnique({
      where: { shareToken: token, isPublic: true },
      select: { id: true },
    })
    if (!collection) {
      return NextResponse.json({ error: 'Collection not found or not public' }, { status: 404 })
    }

    // Under the collection's items prefix, so edits and the share toggle clear it
    const cacheKey = cacheKeys.collectionItems(collection.id, page, `share:${limit}:${sortBy}:${status}:${query}`)
    const cached = serverCache.get<{ items: unknown[]; pagination: unknown }>(cacheKey)
    if (cached) return NextResponse.json(cached)

    const where: Record<string, unknown> = { collectionId: collection.id }
    if (status === 'owned') where.isOwned = true
    if (status === 'missing') where.isOwned = false
    if (query) {
      const numeric = /^\d+$/.test(query) ? parseInt(query, 10) : null
      where.OR = [
        { name: { contains: query, mode: 'insensitive' } },
        ...(numeric !== null && numeric <= 2147483647 ? [{ number: numeric }] : []),
      ]
    }

    const skip = (page - 1) * limit
    const [total, rows] = await Promise.all([
      prisma.item.count({ where }),
      prisma.item.findMany({
        where,
        orderBy: ORDER[sortBy],
        skip,
        take: limit,
        select: { id: true, name: true, number: true, isOwned: true, image: true, customFields: true },
      }),
    ])

    const items = (rows as Array<{ id: string; name: string; number: number | null; isOwned: boolean; image: string | null; customFields: string | null }>).map(
      ({ customFields, image, name, ...rest }) => ({ ...rest, ...shown(name, image, customFields) })
    )
    const body = {
      items,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit), hasMore: skip + items.length < total },
    }
    serverCache.set(cacheKey, body, 30 * 1000)
    return NextResponse.json(body)
  } catch (error) {
    console.error('Error fetching shared items:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export const GET = withRateLimit(handler, rateLimitConfigs.read)
