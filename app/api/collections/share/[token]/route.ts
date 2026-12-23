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

    // Only what the shared page shows: personal notes, condition, ratings and dates stay private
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
        items: {
          select: { id: true, name: true, number: true, isOwned: true, image: true },
          orderBy: [
            { number: 'asc' },
            { name: 'asc' },
          ],
        },
      },
    })

    if (!collection) {
      return NextResponse.json(
        { error: 'Collection not found or not public' },
        { status: 404 }
      )
    }

    const [shown] = await withSeriesDescriptions([collection], await getLocale())
    return NextResponse.json(shown)
  } catch (error) {
    console.error('Error fetching shared collection:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}



