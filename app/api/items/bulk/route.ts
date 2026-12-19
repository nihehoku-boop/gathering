import { NextRequest, NextResponse } from 'next/server'
import { invalidateCollectionCaches } from '@/lib/server-cache'
import { getServerSession } from 'next-auth'
import { authOptions } from "@/lib/auth-config"
import { prisma } from '@/lib/prisma'
import { checkAllAchievements } from '@/lib/achievement-checker'
import { withRateLimit } from '@/lib/rate-limit-middleware'
import { rateLimitConfigs } from '@/lib/rate-limit'
import { logger } from '@/lib/logger'
import { z } from 'zod'
import { sanitizeText, sanitizeUrl } from '@/lib/sanitize'

const MAX_BULK = 5000
const idList = z.array(z.string().min(1).max(64)).min(1).max(MAX_BULK)

// Only these fields may be changed in bulk. Anything else (collectionId, ids) is refused.
const bulkUpdateSchema = z.object({
  itemIds: idList,
  updates: z
    .object({
      isOwned: z.boolean().optional(),
    })
    .strict()
    .refine((u) => Object.keys(u).length > 0, 'Nothing to update'),
})

const bulkCreateSchema = z.object({
  collectionId: z.string().min(1).max(64),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(500),
        number: z.union([z.number(), z.string(), z.null()]).optional(),
        notes: z.string().max(5000).nullable().optional(),
        image: z.string().max(2048).nullable().optional(),
        customFields: z.record(z.string(), z.any()).optional(),
      })
    )
    .min(1)
    .max(MAX_BULK),
})

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : parseInt(String(value), 10)
  return Number.isInteger(n) && n > 0 && n < 2_147_483_647 ? n : null
}

// DELETE - Delete multiple items
async function deleteBulkItemsHandler(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { itemIds } = body

    if (!idList.safeParse(itemIds).success) {
      return NextResponse.json(
        { error: 'Item IDs array is required' },
        { status: 400 }
      )
    }

    // Verify ownership of all items
    const items = await prisma.item.findMany({
      where: { id: { in: itemIds } },
      include: {
        collection: {
          select: { userId: true },
        },
      },
    })

    const unauthorizedItems = items.filter(
      (item: { collection: { userId: string } }) => item.collection.userId !== session.user.id
    )

    if (unauthorizedItems.length > 0) {
      return NextResponse.json(
        { error: 'Unauthorized to delete some items' },
        { status: 403 }
      )
    }

    // Delete items
    await prisma.item.deleteMany({
      where: {
        id: { in: itemIds },
      },
    })

    new Set(items.map((i: { collectionId: string }) => i.collectionId)).forEach((id) => invalidateCollectionCaches(id as string, session.user.id))

    return NextResponse.json({ success: true, deletedCount: itemIds.length })
  } catch (error) {
    logger.error('Error deleting items:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PATCH - Update multiple items (e.g., mark as owned)
async function updateBulkItemsHandler(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const parsed = bulkUpdateSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json({ error: 'Send itemIds and updates with isOwned only' }, { status: 400 })
    }
    const { itemIds, updates } = parsed.data

    // Verify ownership of all items
    const items = await prisma.item.findMany({
      where: { id: { in: itemIds } },
      include: {
        collection: {
          select: { userId: true },
        },
      },
    })

    const unauthorizedItems = items.filter(
      (item: { collection: { userId: string } }) => item.collection.userId !== session.user.id
    )

    if (unauthorizedItems.length > 0) {
      return NextResponse.json(
        { error: 'Unauthorized to update some items' },
        { status: 403 }
      )
    }

    // Update items
    const result = await prisma.item.updateMany({
      where: {
        id: { in: itemIds },
      },
      data: { isOwned: updates.isOwned },
    })

    // Same rule as marking a single item: owned items leave the wishlist unless the user turned that off
    if (updates.isOwned === true) {
      const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { autoRemoveFromWishlist: true } })
      if (user?.autoRemoveFromWishlist !== false) {
        await prisma.wishlistItem.deleteMany({ where: { itemId: { in: itemIds }, wishlist: { userId: session.user.id } } })
      }
    }

    new Set(items.map((i: { collectionId: string }) => i.collectionId)).forEach((id) => invalidateCollectionCaches(id as string, session.user.id))

    return NextResponse.json({ success: true, updatedCount: result.count })
  } catch (error) {
    logger.error('Error updating items:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST - Create multiple items (bulk import)
async function createBulkItemsHandler(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const parsed = bulkCreateSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { error: `Send a collectionId and 1 to ${MAX_BULK} items, each with a name of at most 500 characters` },
        { status: 400 }
      )
    }
    const { collectionId, items } = parsed.data

    // Verify collection belongs to user
    const collection = await prisma.collection.findFirst({
      where: {
        id: collectionId,
        userId: session.user.id,
      },
    })

    if (!collection) {
      return NextResponse.json(
        { error: 'Collection not found' },
        { status: 404 }
      )
    }

    // createManyAndReturn gives back exactly the new rows; looking them up by name
    // afterwards returned older items with the same name instead
    const createdItems = await prisma.item.createManyAndReturn({
      data: items.map((item) => ({
        collectionId,
        name: sanitizeText(item.name, 500),
        number: toNumber(item.number),
        customFields: item.customFields ? JSON.stringify(item.customFields) : '{}',
        notes: item.notes ? sanitizeText(item.notes, 5000) : null,
        image: item.image ? sanitizeUrl(item.image) : null,
        isOwned: false,
      })),
    })

    invalidateCollectionCaches(collectionId, session.user.id)

    // Check and unlock achievements
    const newlyUnlocked = await checkAllAchievements(session.user.id)

    return NextResponse.json({ 
      items: createdItems,
      count: createdItems.length,
      newlyUnlockedAchievements: newlyUnlocked,
    }, { status: 201 })
  } catch (error) {
    logger.error('Error creating bulk items:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export const DELETE = withRateLimit(
  deleteBulkItemsHandler,
  rateLimitConfigs.write,
  async (request) => {
    const session = await getServerSession(authOptions)
    return session?.user?.id
  }
)

export const PATCH = withRateLimit(
  updateBulkItemsHandler,
  rateLimitConfigs.write,
  async (request) => {
    const session = await getServerSession(authOptions)
    return session?.user?.id
  }
)

export const POST = withRateLimit(
  createBulkItemsHandler,
  rateLimitConfigs.write,
  async (request) => {
    const session = await getServerSession(authOptions)
    return session?.user?.id
  }
)
