import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { storiesForItem } from '@/lib/item-stories'
import { withRateLimit } from '@/lib/rate-limit-middleware'
import { rateLimitConfigs } from '@/lib/rate-limit'

/** The stories inside one comic of a shared collection, for visitors */
async function handler(_request: NextRequest, { params }: { params: Promise<{ token: string; itemId: string }> }) {
  try {
    const { token, itemId } = await params
    const item = await prisma.item.findFirst({
      where: { id: itemId, collection: { shareToken: token, isPublic: true } },
      select: {
        number: true,
        customFields: true,
        sourceItemId: true,
        image: true,
        collection: { select: { recommendedCollectionId: true } },
      },
    })
    if (!item) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return NextResponse.json(await storiesForItem(item))
  } catch (error) {
    console.error('Error fetching shared item stories:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export const GET = withRateLimit(handler, rateLimitConfigs.read)
