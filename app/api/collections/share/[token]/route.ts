import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { withSeriesDescriptions } from '@/lib/series-descriptions'
import { getLocale } from '@/lib/i18n/server'

// GET - Get shared collection by token
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> | { token: string } }
) {
  try {
    const resolvedParams = await Promise.resolve(params)
    const { token } = resolvedParams

    // Only what the shared page shows: personal notes, condition, ratings and dates stay private.
    // The items themselves load page by page from ./items
    const collection = await prisma.collection.findUnique({
      where: { shareToken: token, isPublic: true },
      select: {
        id: true,
        name: true,
        description: true,
        category: true,
        coverImage: true,
        coverImageFit: true,
        tags: true,
        recommendedCollectionId: true,
        user: {
          select: {
            id: true,
            name: true,
            image: true,
            badge: true,
          },
        },
        coverImageAspectRatio: true,
      },
    })

    if (!collection) {
      return NextResponse.json(
        { error: 'Collection not found or not public' },
        { status: 404 }
      )
    }

    // Items come page by page from ./items; here only the totals for the header
    const [itemCount, ownedCount, [shown]] = await Promise.all([
      prisma.item.count({ where: { collectionId: collection.id } }),
      prisma.item.count({ where: { collectionId: collection.id, isOwned: true } }),
      withSeriesDescriptions([collection], await getLocale()),
    ])
    return NextResponse.json({ ...shown, itemCount, ownedCount })
  } catch (error) {
    console.error('Error fetching shared collection:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}



