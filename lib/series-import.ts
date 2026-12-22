import { unstable_cache } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { ensureSeriesList } from '@/lib/inducks'
import { CATALOG_TAG } from '@/lib/series-data'
import { buildMatchers, compactKeys, normalize, parseSeriesText, type SeriesAlias } from '@/lib/series-parse'

/** Limits for one import: a whole shelf fits, a scraped dump does not */
export const IMPORT_MAX_CHARS = 200_000
const MAX_SERIES = 60

/** Short Inducks codes that are not German words, so they can stand as names */
const SHORT_CODES = new Set(['MM', 'DD', 'PK'])
const STOP_WORDS = new Set(['die', 'der', 'das', 'den', 'dem', 'des', 'und', 'mit', 'von', 'aus', 'ein', 'bis', 'hat', 'war', 'ist', 'top', 'pop', 'pin', 'art', 'tip', 'tor', 'gag', 'los', 'zoo', 'man', 'bbb', 'www', 'xxl', 'unk'])

/**
 * Every German series with the names people write it by. Series with a
 * ready-made list come first, then the more popular ones, so a name two
 * series share goes to the one collectors mean.
 */
export async function loadAliases(): Promise<SeriesAlias[]> {
  const [pubs, lists, yearly] = await Promise.all([
    prisma.inducksPublication.findMany({ where: { country: 'de' }, select: { code: true, title: true, popularity: true } }),
    prisma.recommendedCollection.findMany({ where: { inducksCode: { not: null } }, select: { name: true, inducksCode: true } }),
    prisma.$queryRaw<{ publicationCode: string }[]>`SELECT DISTINCT "publicationCode" FROM "InducksIssue" WHERE "publicationCode" LIKE 'de/%' AND COALESCE("baseNumber", number) ~ '^[0-9]{4}-[0-9]+$'`,
  ])
  const listName = new Map<string, string>(lists.map((l: { name: string; inducksCode: string | null }) => [l.inducksCode as string, l.name]))
  const yearStyle = new Set(yearly.map((r: { publicationCode: string }) => r.publicationCode))
  type Pub = { code: string; title: string; popularity: number }
  const sorted = (pubs as Pub[]).sort((a, b) => Number(listName.has(b.code)) - Number(listName.has(a.code)) || b.popularity - a.popularity)

  const strong: SeriesAlias[] = []
  const weak: SeriesAlias[] = []
  for (const p of sorted) {
    const names = new Set<string>([p.title])
    const list = listName.get(p.code)
    if (list) names.add(list)
    const short = p.code.slice(3)
    if (SHORT_CODES.has(short) || (short.length >= 3 && !STOP_WORDS.has(short.toLowerCase()))) names.add(short)
    // "Lustiges Taschenbuch Spezial" is written "LTB Spezial", and the other way round
    const bare: string[] = []
    for (const n of [...names]) {
      const ltb = /^(?:Lustiges Taschenbuch|LTB)\s+(?:Sonderband:\s*)?(.+)$/i.exec(n)
      if (ltb) {
        names.add(`LTB ${ltb[1]}`)
        names.add(`Lustiges Taschenbuch ${ltb[1]}`)
        bare.push(ltb[1])
      }
    }
    if (p.code === 'de/LTB') names.add('LTB')
    strong.push({ code: p.code, aliases: [...names], yearStyle: yearStyle.has(p.code) })
    // Plain "Spezial 12" only once every full name is taken, and only for names long enough to mean something
    const loose = bare.filter((b) => b.replace(/[^\p{L}\d]/gu, '').length >= 5)
    if (loose.length) weak.push({ code: p.code, aliases: loose, yearStyle: yearStyle.has(p.code) })
  }
  return [...strong, ...weak]
}

const cachedAliases = unstable_cache(loadAliases, ['series-import-aliases-v1'], { revalidate: 3600, tags: [CATALOG_TAG] })
// Outside a Next.js request (scripts) there is no cache to use
const getAliases = () => cachedAliases().catch(() => loadAliases())

/** The key an item of a ready-made list is matched by: "598", or "1985-07" for yearly series */
export function itemKey(item: { number: number | null; sourceUrl?: string | null }): string | null {
  const hash = item.sourceUrl?.startsWith('inducks:') ? item.sourceUrl.split('#')[1] : null
  if (hash) return hash
  return item.number != null ? String(item.number) : null
}

/** Keys from the request, as our lists spell them; yearly keys get a two-digit issue */
function expand(keys: Set<string>, years: Set<string>, available: Iterable<string>) {
  const wanted = new Set(keys)
  if (years.size) for (const k of available) if (years.has(k.slice(0, 4)) && /^\d{4}-/.test(k)) wanted.add(k)
  return wanted
}

export type SeriesImportRow = {
  code: string
  title: string
  /** Issues found in the text that the series has */
  matched: number
  /** Of those, already marked as owned */
  alreadyOwned: number
  /** Numbers the series does not have, as a short list */
  unknown: string
  unknownCount: number
  /** The user has no collection of this series yet; the import makes one */
  newCollection: boolean
}

export type SeriesImportResult = { rows: SeriesImportRow[]; unread: string[]; marked?: number; created?: number }

type CollectionItem = { id: string; number: number | null; isOwned: boolean; sourceItemId: string | null }

/** The user's collection for a list: the pinned one first, then the oldest */
async function userCollectionFor(userId: string, listId: string) {
  return prisma.collection.findFirst({
    where: { userId, recommendedCollectionId: listId },
    orderBy: [{ isPinned: 'desc' }, { createdAt: 'asc' }],
    select: { id: true, items: { select: { id: true, number: true, isOwned: true, sourceItemId: true } } },
  })
}

/** Copies a ready-made list into the account, the same way the "Add" button does */
async function addListToAccount(userId: string, listId: string) {
  const list = await prisma.recommendedCollection.findUnique({ where: { id: listId }, include: { items: true } })
  if (!list) return null
  return prisma.collection.create({
    data: {
      name: list.name,
      description: list.description,
      category: list.category,
      template: list.template || null,
      customFieldDefinitions: list.customFieldDefinitions || '[]',
      coverImage: list.coverImage,
      coverImageFit: list.coverImageFit || 'contain',
      tags: list.tags || '[]',
      userId,
      recommendedCollectionId: list.id,
      lastSyncedAt: new Date(),
      items: {
        create: list.items.map((item: { id: string; name: string; number: number | null; notes: string | null; image: string | null; customFields: string }) => ({
          sourceItemId: item.id,
          name: item.name,
          number: item.number,
          notes: item.notes,
          image: item.image,
          customFields: item.customFields || '{}',
          isOwned: false,
        })),
      },
    },
    select: { id: true },
  })
}

/**
 * Reads the text and, with commit, marks every issue it names as owned. It
 * only ever adds: nothing already owned is taken away.
 */
export async function importSeriesText(userId: string, text: string, commit: boolean): Promise<SeriesImportResult> {
  const matchers = buildMatchers(await getAliases())
  const parsed = parseSeriesText(text.slice(0, IMPORT_MAX_CHARS), matchers)
  const series = parsed.series.slice(0, MAX_SERIES)
  const pubs = await prisma.inducksPublication.findMany({ where: { code: { in: series.map((s) => s.code) } }, select: { code: true, title: true } })
  const titleOf = new Map(pubs.map((p: { code: string; title: string }) => [p.code, p.title]))

  const rows: SeriesImportRow[] = []
  let marked = 0
  let created = 0

  for (const s of series) {
    // The list's issues: from the ready-made list when there is one, else straight from Inducks
    let list = await prisma.recommendedCollection.findFirst({ where: { inducksCode: s.code }, orderBy: { createdAt: 'asc' }, select: { id: true, name: true } })
    if (!list && commit) {
      const made = await ensureSeriesList(s.code)
      if (made) list = await prisma.recommendedCollection.findUnique({ where: { id: made.id }, select: { id: true, name: true } })
    }
    const listItems = list
      ? await prisma.recommendedItem.findMany({ where: { recommendedCollectionId: list.id }, select: { id: true, number: true, sourceUrl: true } })
      : []
    const available = new Map<string, string | null>() // key → recommended item id
    if (list) {
      for (const i of listItems) {
        const k = itemKey(i)
        if (k && !available.has(k)) available.set(k, i.id)
      }
    } else {
      const issues = await prisma.inducksIssue.findMany({ where: { publicationCode: s.code }, select: { number: true, baseNumber: true } })
      for (const i of issues) available.set(i.baseNumber ?? i.number, null)
    }

    const wanted = expand(s.keys, s.years, available.keys())
    const hits = [...wanted].filter((k) => available.has(k))
    const unknown = [...wanted].filter((k) => !available.has(k))

    let collection = list ? await userCollectionFor(userId, list.id) : null
    const newCollection = !collection
    let alreadyOwned = 0

    if (collection) {
      // Items point at their list entry; older copies only have the number to go by
      const keyBySource = new Map([...available].filter(([, id]) => id).map(([k, id]) => [id as string, k]))
      const hitSet = new Set(hits)
      const ownedKeys = new Set<string>()
      for (const item of collection.items) {
        const k = item.sourceItemId ? keyBySource.get(item.sourceItemId) : item.number != null ? String(item.number) : null
        if (k && hitSet.has(k) && item.isOwned) ownedKeys.add(k)
      }
      alreadyOwned = ownedKeys.size
    }

    if (commit && list && hits.length) {
      if (!collection) {
        const made = await addListToAccount(userId, list.id)
        if (made) {
          created++
          collection = await userCollectionFor(userId, list.id)
        }
      }
      if (collection) {
        const hitSet = new Set(hits)
        const keyBySource = new Map([...available].filter(([, id]) => id).map(([k, id]) => [id as string, k]))
        const ids = collection.items
          .filter((item: CollectionItem) => !item.isOwned)
          .filter((item: CollectionItem) => {
            const k = item.sourceItemId ? keyBySource.get(item.sourceItemId) : item.number != null ? String(item.number) : null
            return k != null && hitSet.has(k)
          })
          .map((item: CollectionItem) => item.id)
        if (ids.length) {
          const res = await prisma.item.updateMany({ where: { id: { in: ids }, collection: { userId } }, data: { isOwned: true } })
          marked += res.count
          // Same rule as ticking an issue by hand: owned issues leave the wishlist unless the user turned that off
          const user = await prisma.user.findUnique({ where: { id: userId }, select: { autoRemoveFromWishlist: true } })
          if (user?.autoRemoveFromWishlist !== false) {
            await prisma.wishlistItem.deleteMany({ where: { itemId: { in: ids }, wishlist: { userId } } })
          }
        }
      }
    }

    rows.push({
      code: s.code,
      title: list?.name ?? titleOf.get(s.code) ?? s.code,
      matched: hits.length,
      alreadyOwned,
      unknown: compactKeys(unknown.slice(0, 200)),
      unknownCount: unknown.length,
      newCollection,
    })
  }

  return commit ? { rows, unread: parsed.unread, marked, created } : { rows, unread: parsed.unread }
}

/** One line per series, in the same words the import reads: "Lustiges Taschenbuch: 1–250, 300" */
export async function seriesTextExport(userId: string, which: 'owned' | 'missing'): Promise<string> {
  const collections = await prisma.collection.findMany({
    where: { userId },
    orderBy: [{ isPinned: 'desc' }, { name: 'asc' }],
    select: { name: true, recommendedCollectionId: true, items: { select: { number: true, isOwned: true, sourceItemId: true } } },
  })
  const listIds = collections.map((c: { recommendedCollectionId: string | null }) => c.recommendedCollectionId).filter(Boolean) as string[]
  const sources = await prisma.recommendedItem.findMany({ where: { recommendedCollectionId: { in: listIds } }, select: { id: true, number: true, sourceUrl: true } })
  const keyOf = new Map(sources.map((s: { id: string; number: number | null; sourceUrl: string | null }) => [s.id, itemKey(s)]))
  // The list's own name, so a renamed collection still reads back in
  const lists = await prisma.recommendedCollection.findMany({ where: { id: { in: listIds } }, select: { id: true, name: true } })
  const listName = new Map(lists.map((l: { id: string; name: string }) => [l.id, l.name]))

  const lines: string[] = []
  for (const c of collections) {
    const keys = c.items
      .filter((i: { isOwned: boolean }) => (which === 'owned' ? i.isOwned : !i.isOwned))
      .map((i: { number: number | null; sourceItemId: string | null }) => (i.sourceItemId ? keyOf.get(i.sourceItemId) : null) ?? (i.number != null ? String(i.number) : null))
      .filter((k: string | null): k is string => Boolean(k))
    if (keys.length) lines.push(`${(c.recommendedCollectionId && listName.get(c.recommendedCollectionId)) || c.name}: ${compactKeys([...new Set<string>(keys)])}`)
  }
  return lines.join('\n')
}

type BackupItem = { name?: unknown; number?: unknown; key?: unknown; isOwned?: unknown; notes?: unknown; wear?: unknown; personalRating?: unknown; logDate?: unknown }
type BackupCollection = { name?: unknown; series?: unknown; items?: unknown }

/**
 * Restores a collection from a Colletro backup into the series it belongs to,
 * so it stays linked: new issues keep arriving and the series page knows it.
 * Older backups carry no series code; then the name has to be the series'
 * own. Returns null when no series fits, and the caller imports it as before.
 */
export async function importBackupIntoSeries(userId: string, data: BackupCollection): Promise<{ id: string; name: string; matched: number } | null> {
  let code = typeof data.series === 'string' && /^[a-z]{2}\/[A-Za-z0-9]+$/.test(data.series) ? data.series : null
  if (!code && typeof data.name === 'string') {
    const name = normalize(data.name)
    const hit = buildMatchers(await getAliases()).find((m) => m.norm === name)
    if (hit) code = hit.code
  }
  if (!code) return null
  const list = await ensureSeriesList(code)
  if (!list) return null

  let collection = await userCollectionFor(userId, list.id)
  if (!collection) {
    if (!(await addListToAccount(userId, list.id))) return null
    collection = await userCollectionFor(userId, list.id)
    if (!collection) return null
  }
  const sources = await prisma.recommendedItem.findMany({ where: { recommendedCollectionId: list.id }, select: { id: true, number: true, sourceUrl: true } })
  const keyBySource = new Map<string, string | null>(sources.map((s: { id: string; number: number | null; sourceUrl: string | null }) => [s.id, itemKey(s)]))
  const byKey = new Map<string, CollectionItem>()
  for (const item of collection.items as CollectionItem[]) {
    const k = (item.sourceItemId && keyBySource.get(item.sourceItemId)) || (item.number != null ? String(item.number) : null)
    if (k && !byKey.has(k)) byKey.set(k, item)
  }

  const own: string[] = []
  const details: { id: string; data: Record<string, unknown> }[] = []
  let matched = 0
  for (const raw of Array.isArray(data.items) ? (data.items as BackupItem[]) : []) {
    const key = typeof raw.key === 'string' ? raw.key : typeof raw.number === 'number' ? String(raw.number) : typeof raw.number === 'string' && /^\d+$/.test(raw.number) ? raw.number : null
    const item = key ? byKey.get(key) : undefined
    if (!item) continue
    matched++
    if ((raw.isOwned === true || raw.isOwned === 'true' || raw.isOwned === 'Yes') && !item.isOwned) own.push(item.id)
    // Notes, condition, rating and date come along; they never overwrite anything
    const extra: Record<string, unknown> = {}
    if (typeof raw.notes === 'string' && raw.notes.trim()) extra.notes = raw.notes.slice(0, 2000)
    if (typeof raw.wear === 'string' && raw.wear.trim()) extra.wear = raw.wear.slice(0, 50)
    if (typeof raw.personalRating === 'number' && raw.personalRating >= 1 && raw.personalRating <= 10) extra.personalRating = Math.round(raw.personalRating)
    if (typeof raw.logDate === 'string' && !Number.isNaN(Date.parse(raw.logDate))) extra.logDate = new Date(raw.logDate)
    if (Object.keys(extra).length) details.push({ id: item.id, data: extra })
  }

  if (own.length) await prisma.item.updateMany({ where: { id: { in: own }, collection: { userId } }, data: { isOwned: true } })
  if (details.length) {
    const current = await prisma.item.findMany({ where: { id: { in: details.map((d) => d.id) } }, select: { id: true, notes: true, wear: true, personalRating: true, logDate: true } })
    const now = new Map(current.map((c: { id: string; notes: string | null; wear: string | null; personalRating: number | null; logDate: Date | null }) => [c.id, c]))
    const updates = details
      .map((d) => {
        const c = now.get(d.id) as Record<string, unknown> | undefined
        const fill = Object.fromEntries(Object.entries(d.data).filter(([k]) => c && (c[k] == null || c[k] === '')))
        return Object.keys(fill).length ? prisma.item.update({ where: { id: d.id }, data: fill }) : null
      })
      .filter((u): u is NonNullable<typeof u> => u !== null)
    for (let i = 0; i < updates.length; i += 100) await prisma.$transaction(updates.slice(i, i + 100))
  }
  const name = (await prisma.collection.findUnique({ where: { id: collection.id }, select: { name: true } }))?.name ?? ''
  return { id: collection.id, name, matched }
}
