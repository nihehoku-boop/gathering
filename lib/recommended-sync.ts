import { prisma } from '@/lib/prisma'
import { invalidateCollectionCaches } from '@/lib/server-cache'
import { sendNewVolumesEmail } from '@/lib/email'
import { logger } from '@/lib/logger'

/**
 * Keeps user collections that were created from a ready-made list in step
 * with that list.
 *
 * Items are linked to their ready-made counterpart through `sourceItemId`.
 * Collections made before that link existed are matched once by number and
 * name (or by number alone when the name was edited), then keep the link.
 *
 * A sync never touches what belongs to the user: owned state, notes they
 * wrote, condition, rating, dates, renamed items or a picture they chose.
 * It adds volumes that are new, fills a missing cover, and fills empty
 * template fields such as the release date.
 *
 * Only volumes added to the list after the collection's last sync are
 * created. A volume the user deleted on purpose stays deleted.
 */

type SourceItem = {
  id: string
  createdAt: Date
  name: string
  number: number | null
  notes: string | null
  image: string | null
  customFields: string
}

type UserItem = {
  id: string
  name: string
  number: number | null
  image: string | null
  customFields: string
  sourceItemId: string | null
}

export interface SyncResult {
  added: number
  /** The volumes that were added, in list order */
  addedItems: Array<{ name: string; number: number | null; image: string | null }>
  linked: number
  updated: number
}

function parseFields(json: string | null | undefined): Record<string, unknown> {
  try {
    const value = JSON.parse(json || '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  } catch {
    return {}
  }
}

const norm = (name: string) => name.trim().toLowerCase()

/** Pairs each ready-made item with the user's copy, if there is one. */
export function matchItems(source: SourceItem[], items: UserItem[]) {
  const bySource = new Map<string, UserItem>()
  const free = new Set(items)
  for (const item of items) {
    if (item.sourceItemId && !bySource.has(item.sourceItemId)) {
      bySource.set(item.sourceItemId, item)
      free.delete(item)
    }
  }

  const pairs: Array<{ source: SourceItem; item: UserItem | null; newLink: boolean }> = []
  const unmatched: SourceItem[] = []
  for (const s of source) {
    const linked = bySource.get(s.id)
    if (linked) pairs.push({ source: s, item: linked, newLink: false })
    else unmatched.push(s)
  }

  // Legacy items: exact number and name first, then number alone, then name alone
  const passes: Array<(s: SourceItem, i: UserItem) => boolean> = [
    (s, i) => s.number === i.number && norm(s.name) === norm(i.name),
    (s, i) => s.number != null && s.number === i.number,
    (s, i) => s.number == null && i.number == null && norm(s.name) === norm(i.name),
  ]
  let rest = unmatched
  for (const pass of passes) {
    const next: SourceItem[] = []
    for (const s of rest) {
      const hit = [...free].find((i) => !i.sourceItemId && pass(s, i))
      if (hit) {
        free.delete(hit)
        pairs.push({ source: s, item: hit, newLink: true })
      } else next.push(s)
    }
    rest = next
  }
  for (const s of rest) pairs.push({ source: s, item: null, newLink: false })
  return pairs
}

/** Brings one user collection up to date with its ready-made list. */
export async function syncCollectionItems(
  collectionId: string,
  recommendedCollectionId: string,
  /** Volumes added to the list after this moment are new to the collection */
  since: Date,
): Promise<SyncResult> {
  const [source, items] = await Promise.all([
    prisma.recommendedItem.findMany({
      where: { recommendedCollectionId },
      select: { id: true, createdAt: true, name: true, number: true, notes: true, image: true, customFields: true },
      orderBy: [{ number: 'asc' }, { name: 'asc' }],
    }),
    prisma.item.findMany({
      where: { collectionId },
      select: { id: true, name: true, number: true, image: true, customFields: true, sourceItemId: true },
    }),
  ])

  const result: SyncResult = { added: 0, addedItems: [], linked: 0, updated: 0 }
  const toCreate: SourceItem[] = []
  const updates: Array<{ id: string; data: { sourceItemId?: string; image?: string; customFields?: string } }> = []

  for (const { source: s, item, newLink } of matchItems(source, items)) {
    if (!item) {
      if (s.createdAt > since) toCreate.push(s)
      continue
    }
    const data: { sourceItemId?: string; image?: string; customFields?: string } = {}
    if (newLink) data.sourceItemId = s.id
    if (!item.image && s.image) data.image = s.image
    const mine = parseFields(item.customFields)
    const theirs = parseFields(s.customFields)
    let fieldsChanged = false
    for (const [key, value] of Object.entries(theirs)) {
      if ((mine[key] === undefined || mine[key] === '') && value !== '' && value != null) {
        mine[key] = value
        fieldsChanged = true
      }
    }
    if (fieldsChanged) data.customFields = JSON.stringify(mine)
    if (Object.keys(data).length) {
      updates.push({ id: item.id, data })
      if (newLink) result.linked++
      if (data.image || data.customFields) result.updated++
    }
  }

  if (toCreate.length) {
    await prisma.item.createMany({
      data: toCreate.map((s) => ({
        collectionId,
        name: s.name,
        number: s.number,
        notes: s.notes,
        image: s.image,
        customFields: s.customFields || '{}',
        sourceItemId: s.id,
        isOwned: false,
      })),
    })
    result.added = toCreate.length
    result.addedItems = toCreate.map((s) => ({ name: s.name, number: s.number, image: s.image }))
  }

  // Small batches keep the connection pool calm on big lists
  for (let i = 0; i < updates.length; i += 25) {
    await prisma.$transaction(updates.slice(i, i + 25).map((u) => prisma.item.update({ where: { id: u.id }, data: u.data })))
  }

  return result
}

/**
 * Pushes a ready-made list to every user collection made from it. Used after
 * new volumes were added, so collectors see them without doing anything.
 */
export async function propagateRecommendedCollection(recommendedCollectionId: string) {
  const collections = await prisma.collection.findMany({
    where: { recommendedCollectionId },
    select: {
      id: true,
      name: true,
      userId: true,
      lastSyncedAt: true,
      createdAt: true,
      user: { select: { name: true, email: true, emailVerified: true, notifyNewVolumes: true, emailNewVolumes: true } },
    },
  })
  const totals = { collections: collections.length, added: 0, linked: 0, updated: 0 }
  for (const c of collections) {
    const r = await syncCollectionItems(c.id, recommendedCollectionId, c.lastSyncedAt ?? c.createdAt)
    totals.added += r.added
    totals.linked += r.linked
    totals.updated += r.updated
    if (r.added || r.updated || r.linked) {
      await prisma.collection.update({ where: { id: c.id }, data: { lastSyncedAt: new Date() } })
      invalidateCollectionCaches(c.id, c.userId)
    }
    if (r.added) await notifyNewVolumes(c, r.addedItems)
  }
  return totals
}

const label = (v: { name: string; number: number | null }) => (v.number != null ? `${v.name} (${v.number})` : v.name)

/** Bell entry and, if the user wants it, an email about volumes a sync added */
async function notifyNewVolumes(
  collection: {
    id: string
    name: string
    userId: string
    user: { name: string | null; email: string; emailVerified: Date | null; notifyNewVolumes: boolean; emailNewVolumes: boolean }
  },
  volumes: SyncResult['addedItems'],
) {
  const link = `/collections/${collection.id}`
  const total = volumes.length
  try {
    if (collection.user.notifyNewVolumes) {
      const newest = volumes[volumes.length - 1]
      await prisma.notification.create({
        data: {
          userId: collection.userId,
          type: 'new-volumes',
          collectionId: collection.id,
          link,
          image: newest.image,
          title: total === 1 ? `New in ${collection.name}` : `${total} new volumes in ${collection.name}`,
          body: volumes.slice(-3).reverse().map(label).join(', ') + (total > 3 ? ` and ${total - 3} more` : ''),
        },
      })
    }
    // Only to confirmed addresses
    if (collection.user.emailNewVolumes && collection.user.emailVerified) {
      const appUrl = (process.env.NEXTAUTH_URL || 'https://www.colletro.com').replace(/\/$/, '')
      await sendNewVolumesEmail(collection.user.email, {
        userName: collection.user.name,
        collectionName: collection.name,
        collectionUrl: appUrl + link,
        volumes: volumes.slice(-10).reverse().map(label),
        total,
      })
    }
  } catch (error) {
    // A failed notification must not undo or block the sync
    logger.error('[sync] notification failed', error)
  }
}
