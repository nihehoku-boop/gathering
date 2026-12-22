/**
 * Collections with "autoWishlist" put every item that is not owned on the
 * wishlist. These entries are not stored: they are read fresh each time, so
 * ticking an item off or a new volume arriving shows up at once.
 */
import { prisma } from '@/lib/prisma'
import { chosenCoverOf } from '@/lib/variant-covers'

export const AUTO_PREFIX = 'auto:'
const LIMIT = 5000

export type AutoWishlistEntry = {
  id: string
  itemId: string
  collectionId: string
  itemName: string
  itemNumber: number | null
  itemImage: string | null
  collectionName: string
  notes: null
  createdAt: Date
  auto: true
}

function chosenCover(customFields: unknown): string | null {
  try {
    const cf = typeof customFields === 'string' ? JSON.parse(customFields) : customFields
    return chosenCoverOf(cf as { coverVariant?: unknown; coverVariantImage?: unknown } | null)
  } catch {
    return null
  }
}

export async function autoWishlistEntries(userId: string): Promise<AutoWishlistEntry[]> {
  const items = (await prisma.item.findMany({
    where: { isOwned: false, collection: { userId, autoWishlist: true } },
    orderBy: [{ collectionId: 'asc' }, { number: 'asc' }],
    take: LIMIT,
    select: { id: true, name: true, number: true, image: true, customFields: true, createdAt: true, collectionId: true, collection: { select: { name: true } } },
  })) as { id: string; name: string; number: number | null; image: string | null; customFields: unknown; createdAt: Date; collectionId: string; collection: { name: string } }[]
  return items.map((i) => ({
    id: `${AUTO_PREFIX}${i.id}`,
    itemId: i.id,
    collectionId: i.collectionId,
    itemName: i.name,
    itemNumber: i.number,
    itemImage: chosenCover(i.customFields) ?? i.image,
    collectionName: i.collection.name,
    notes: null,
    createdAt: i.createdAt,
    auto: true,
  }))
}

/** Stored entries first; automatic ones only for items not already on the list. */
export function mergeWishlist<T extends { itemId: string | null }>(stored: T[], auto: AutoWishlistEntry[]) {
  const have = new Set(stored.map((s) => s.itemId).filter(Boolean))
  return [...stored, ...auto.filter((a) => !have.has(a.itemId))]
}
