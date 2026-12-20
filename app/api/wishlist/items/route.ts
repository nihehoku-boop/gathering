import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from "@/lib/auth-config"
import { prisma } from '@/lib/prisma'
import { withRateLimit } from '@/lib/rate-limit-middleware'
import { rateLimitConfigs } from '@/lib/rate-limit'
import { logger } from '@/lib/logger'

// POST - Add items to wishlist
async function addWishlistItemsHandler(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { items } = body // Array of { itemId, collectionId, itemName, itemNumber, itemImage, collectionName, notes }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: 'Items array is required' },
        { status: 400 }
      )
    }

    // Get or create wishlist
    let wishlist = await prisma.wishlist.findFirst({
      where: { userId: session.user.id },
    })

    if (!wishlist) {
      const { randomBytes } = await import('crypto')
      const shareToken = randomBytes(16).toString('hex')
      wishlist = await prisma.wishlist.create({
        data: {
          userId: session.user.id,
          shareToken,
        },
      })
    }

    if (items.length > 2000) {
      return NextResponse.json({ error: 'Too many items at once' }, { status: 400 })
    }

    // Items from a collection must be the user's own; name, number and cover come from the database
    const ids = [...new Set(items.map((item: any) => item.itemId).filter((id: unknown): id is string => typeof id === 'string'))] as string[]
    const owned = ids.length
      ? ((await prisma.item.findMany({
          where: { id: { in: ids }, collection: { userId: session.user.id } },
          select: { id: true, name: true, number: true, image: true, collectionId: true, collection: { select: { name: true } } },
        })) as { id: string; name: string; number: number | null; image: string | null; collectionId: string; collection: { name: string } }[])
      : []
    const ownedById = new Map(owned.map((i) => [i.id, i]))
    // There is no unique index, so skip what is already on the list ourselves
    const already = new Set(
      ((await prisma.wishlistItem.findMany({ where: { wishlistId: wishlist.id, itemId: { in: ids } }, select: { itemId: true } })) as { itemId: string | null }[]).map((w) => w.itemId)
    )

    const seen = new Set<string>()
    const rows = []
    for (const item of items as any[]) {
      if (item.itemId) {
        const own = ownedById.get(item.itemId)
        if (!own || already.has(own.id) || seen.has(own.id)) continue
        seen.add(own.id)
        rows.push({
          wishlistId: wishlist.id,
          itemId: own.id,
          collectionId: own.collectionId,
          itemName: own.name,
          itemNumber: own.number,
          itemImage: own.image,
          collectionName: own.collection.name,
          notes: typeof item.notes === 'string' ? item.notes.slice(0, 1000) : null,
        })
      } else if (typeof item.itemName === 'string' && item.itemName.trim()) {
        // A free entry that is not in any collection
        rows.push({
          wishlistId: wishlist.id,
          itemId: null,
          collectionId: null,
          itemName: item.itemName.trim().slice(0, 300),
          itemNumber: Number.isInteger(item.itemNumber) ? item.itemNumber : null,
          itemImage: null,
          collectionName: typeof item.collectionName === 'string' ? item.collectionName.slice(0, 200) : null,
          notes: typeof item.notes === 'string' ? item.notes.slice(0, 1000) : null,
        })
      }
    }
    const createdItems = rows.length ? await prisma.wishlistItem.createMany({ data: rows }) : { count: 0 }

    const wishlistItems = await prisma.wishlistItem.findMany({
      where: { wishlistId: wishlist.id, itemId: { in: ids } },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json({ success: true, items: wishlistItems, count: createdItems.count })
  } catch (error) {
    logger.error('Error adding items to wishlist:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE - Remove items from wishlist
async function deleteWishlistItemsHandler(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    // Automatic entries are not stored; they leave when the item is owned or the switch is off
    const rawIds = searchParams.get('ids')?.split(',') || []
    const itemIds = rawIds.filter((id) => id && !id.startsWith('auto:'))
    if (itemIds.length === 0 && rawIds.length > 0) {
      return NextResponse.json({ success: true, count: 0 })
    }

    if (itemIds.length === 0) {
      return NextResponse.json(
        { error: 'Item IDs are required' },
        { status: 400 }
      )
    }

    // Verify wishlist ownership
    const wishlist = await prisma.wishlist.findFirst({
      where: { userId: session.user.id },
    })

    if (!wishlist) {
      return NextResponse.json(
        { error: 'Wishlist not found' },
        { status: 404 }
      )
    }

    // Check if we're deleting by itemId or wishlistItem id
    const byItemId = searchParams.get('byItemId') === 'true'
    
    if (byItemId) {
      // Delete by itemId (used when removing from collection view)
      await prisma.wishlistItem.deleteMany({
        where: {
          itemId: { in: itemIds },
          wishlistId: wishlist.id,
        },
      })
    } else {
      // Delete by wishlistItem id (default behavior for wishlist page)
      await prisma.wishlistItem.deleteMany({
        where: {
          id: { in: itemIds },
          wishlistId: wishlist.id,
        },
      })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    logger.error('Error deleting wishlist items:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export const POST = withRateLimit(
  addWishlistItemsHandler,
  rateLimitConfigs.write,
  async (request) => {
    const session = await getServerSession(authOptions)
    return session?.user?.id
  }
)

export const DELETE = withRateLimit(
  deleteWishlistItemsHandler,
  rateLimitConfigs.write,
  async (request) => {
    const session = await getServerSession(authOptions)
    return session?.user?.id
  }
)



