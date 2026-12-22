import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from "@/lib/auth-config"
import { prisma } from '@/lib/prisma'
import { itemKey, seriesTextExport } from '@/lib/series-import'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const format = request.nextUrl.searchParams.get('format') || 'json'

    // A short text list per series, which the import reads back: owned issues, or the ones still missing
    if (format === 'list' || format === 'missing') {
      const body = await seriesTextExport(session.user.id, format === 'list' ? 'owned' : 'missing')
      const date = new Date().toISOString().split('T')[0]
      return new NextResponse(body + '\n', {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Content-Disposition': `attachment; filename="colletro_${format === 'list' ? 'sammlung' : 'fehlliste'}_${date}.txt"`,
        },
      })
    }

    const collections = await prisma.collection.findMany({
      where: { userId: session.user.id },
      include: {
        items: {
          orderBy: [
            { number: 'asc' },
            { name: 'asc' },
          ],
        },
      },
    })

    if (format === 'csv') {
      // Generate CSV for all collections
      const lines: string[] = []
      
      collections.forEach((collection: { name: string; description: string | null; category: string | null; items: { number: number | null; name: string; isOwned: boolean; image: string | null; alternativeImages: string; notes: string | null; wear: string | null; personalRating: number | null; logDate: Date | null }[] }) => {
        lines.push(`Collection: ${collection.name}`)
        lines.push(`Description: ${collection.description || ''}`)
        lines.push(`Category: ${collection.category || ''}`)
        lines.push('')
        lines.push('Number,Name,Owned,Image,Alternative Images,Notes,Wear,Rating,Log Date')
        
        collection.items.forEach((item: { number: number | null; name: string; isOwned: boolean; image: string | null; alternativeImages: string; notes: string | null; wear: string | null; personalRating: number | null; logDate: Date | null }) => {
          let altImages = ''
          try {
            const parsed = item.alternativeImages ? JSON.parse(item.alternativeImages) : []
            altImages = Array.isArray(parsed) ? parsed.join('; ') : ''
          } catch {
            altImages = ''
          }

          const row = [
            item.number?.toString() || '',
            `"${item.name.replace(/"/g, '""')}"`,
            item.isOwned ? 'Yes' : 'No',
            item.image || '',
            `"${altImages.replace(/"/g, '""')}"`,
            `"${(item.notes || '').replace(/"/g, '""')}"`,
            item.wear || '',
            item.personalRating?.toString() || '',
            item.logDate ? new Date(item.logDate).toISOString().split('T')[0] : '',
          ]
          lines.push(row.join(','))
        })
        
        lines.push('')
        lines.push('---')
        lines.push('')
      })

      return new NextResponse(lines.join('\n'), {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="all_collections_${new Date().toISOString().split('T')[0]}.csv"`,
        },
      })
    } else {
      // Generate JSON. Collections made from a series keep its Inducks code and each issue's key, so an import can link them up again
      const listIds = collections.map((c: { recommendedCollectionId: string | null }) => c.recommendedCollectionId).filter(Boolean) as string[]
      const [lists, sources] = await Promise.all([
        prisma.recommendedCollection.findMany({ where: { id: { in: listIds } }, select: { id: true, inducksCode: true } }),
        prisma.recommendedItem.findMany({ where: { recommendedCollectionId: { in: listIds } }, select: { id: true, number: true, sourceUrl: true } }),
      ])
      const seriesOf = new Map(lists.map((l: { id: string; inducksCode: string | null }) => [l.id, l.inducksCode]))
      const keyOf = new Map(sources.map((i: { id: string; number: number | null; sourceUrl: string | null }) => [i.id, itemKey(i)]))
      const exportData = {
        exportedAt: new Date().toISOString(),
        collections: collections.map((collection: { name: string; description: string | null; category: string | null; coverImage: string | null; coverImageAspectRatio: string | null; tags: string; recommendedCollectionId: string | null; items: { number: number | null; name: string; isOwned: boolean; image: string | null; alternativeImages: string; notes: string | null; wear: string | null; personalRating: number | null; logDate: Date | null; sourceItemId: string | null }[] }) => ({
          name: collection.name,
          series: (collection.recommendedCollectionId && seriesOf.get(collection.recommendedCollectionId)) || undefined,
          description: collection.description,
          category: collection.category,
          coverImage: collection.coverImage,
          coverImageAspectRatio: collection.coverImageAspectRatio,
          tags: collection.tags ? JSON.parse(collection.tags) : [],
          items: collection.items.map((item: { number: number | null; name: string; isOwned: boolean; image: string | null; alternativeImages: string; notes: string | null; wear: string | null; personalRating: number | null; logDate: Date | null; sourceItemId: string | null }) => {
            let altImages: string[] = []
            try {
              const parsed = item.alternativeImages ? JSON.parse(item.alternativeImages) : []
              altImages = Array.isArray(parsed) ? parsed : []
            } catch {
              altImages = []
            }

            return {
              name: item.name,
              number: item.number,
              key: (item.sourceItemId && keyOf.get(item.sourceItemId)) || undefined,
              isOwned: item.isOwned,
              image: item.image,
              alternativeImages: altImages,
              notes: item.notes,
              wear: item.wear,
              personalRating: item.personalRating,
              logDate: item.logDate ? new Date(item.logDate).toISOString() : null,
            }
          }),
        })),
      }

      return NextResponse.json(exportData, {
        headers: {
          'Content-Disposition': `attachment; filename="all_collections_${new Date().toISOString().split('T')[0]}.json"`,
        },
      })
    }
  } catch (error) {
    console.error('Error exporting collections:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}



