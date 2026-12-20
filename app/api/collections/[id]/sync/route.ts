import { NextRequest, NextResponse } from 'next/server'
import { invalidateCollectionCaches } from '@/lib/server-cache'
import { getServerSession } from 'next-auth'
import { authOptions } from "@/lib/auth-config"
import { prisma } from '@/lib/prisma'
import { withRateLimit } from '@/lib/rate-limit-middleware'
import { rateLimitConfigs } from '@/lib/rate-limit'
import { logger } from '@/lib/logger'
import { syncCollectionItems } from '@/lib/recommended-sync'

async function syncCollectionHandler(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Resolve params
    const resolvedParams = await Promise.resolve(params)
    const collectionId = resolvedParams.id

    // Get the user's collection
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

    if (!collection.recommendedCollectionId) {
      return NextResponse.json(
        { error: 'This collection is not from a recommended collection' },
        { status: 400 }
      )
    }

    // Get the recommended collection
    const recommendedCollection = await prisma.recommendedCollection.findUnique({
      where: { id: collection.recommendedCollectionId },
    })

    if (!recommendedCollection) {
      return NextResponse.json(
        { error: 'Recommended collection not found' },
        { status: 404 }
      )
    }

    // Get the request body to check if user wants to preserve customizations
    const body = await request.json().catch(() => ({}))
    const preserveCustomizations = body.preserveCustomizations === true

    // Update collection metadata
    const updateData: any = {
      name: recommendedCollection.name,
      description: recommendedCollection.description,
      category: recommendedCollection.category,
      coverImage: recommendedCollection.coverImage,
      tags: recommendedCollection.tags,
      lastSyncedAt: new Date(),
    }

    // Keep whatever the user changed on the collection itself
    if (preserveCustomizations) {
      for (const field of ['name', 'description', 'category', 'coverImage', 'tags'] as const) {
        if (collection[field] !== recommendedCollection[field]) updateData[field] = collection[field]
      }
    }

    await prisma.collection.update({
      where: { id: collectionId },
      data: updateData,
    })

    // Items: add new volumes, fill missing covers and fields, never touch owned state or user edits
    await syncCollectionItems(collectionId, recommendedCollection.id, collection.lastSyncedAt ?? collection.createdAt)

    // Fetch the updated collection with items
    const finalCollection = await prisma.collection.findUnique({
      where: { id: collectionId },
      include: {
        items: {
          orderBy: [
            { number: 'asc' },
            { name: 'asc' },
          ],
        },
      },
    })

    invalidateCollectionCaches(collectionId, session.user.id)
    return NextResponse.json(finalCollection)
  } catch (error) {
    logger.error('Error syncing collection:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export const POST = withRateLimit(
  syncCollectionHandler,
  rateLimitConfigs.write,
  async (request) => {
    const session = await getServerSession(authOptions)
    return session?.user?.id
  }
)

