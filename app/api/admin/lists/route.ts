import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/admin-guard'

/**
 * GET /api/admin/lists: every ready-made list with counts, for the admin table.
 * Sends counts instead of all items (the old dashboard loaded every item of every list).
 */
export async function GET() {
  const auth = await requireAdmin()
  if ('response' in auth) return auth.response

  const lists = await prisma.recommendedCollection.findMany({
    select: {
      id: true,
      name: true,
      description: true,
      category: true,
      template: true,
      customFieldDefinitions: true,
      coverImage: true,
      coverImageFit: true,
      tags: true,
      isPublic: true,
      sourceKey: true,
      inducksCode: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { items: true } },
    },
  })
  const usage = (await prisma.collection.groupBy({
    by: ['recommendedCollectionId'],
    where: { recommendedCollectionId: { not: null } },
    _count: { _all: true },
  })) as { recommendedCollectionId: string; _count: { _all: number } }[]
  const users = new Map(usage.map((u) => [u.recommendedCollectionId, u._count._all]))

  return NextResponse.json(
    lists.map(({ _count, ...l }: { _count: { items: number }; id: string } & Record<string, unknown>) => ({
      ...l,
      itemCount: _count.items,
      userCount: users.get(l.id) ?? 0,
    }))
  )
}
