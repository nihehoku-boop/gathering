import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { prisma } from '@/lib/prisma'
import { storiesForItem } from '@/lib/item-stories'

/** The stories inside the comic an item stands for, for the item's owner */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params

  const item = await prisma.item.findUnique({
    where: { id },
    select: {
      number: true,
      customFields: true,
      sourceItemId: true,
      image: true,
      collection: { select: { userId: true, recommendedCollectionId: true } },
    },
  })
  if (!item || item.collection.userId !== session.user.id) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  return NextResponse.json(await storiesForItem(item))
}
