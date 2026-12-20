import { prisma } from '@/lib/prisma'
import { autoWishlistEntries } from '@/lib/wishlist-auto'

/**
 * What a collector owns, seen through Inducks: which stories are on the
 * shelf, who drew and wrote them, which characters appear, how the
 * series are filled. Feeds the statistics page and the achievements.
 *
 * Queries run one after another (the database allows few connections)
 * and large id lists are sent in chunks.
 */

export type NamedCount = { code: string; name: string; nameDe?: string | null; count: number }

export type SeriesStat = {
  collectionId: string
  name: string
  inducksCode: string | null
  owned: number
  total: number
  percent: number
  /** Longest stretch of consecutive volume numbers you own */
  longestRun: { from: number; to: number; length: number } | null
}

export type CollectorProfile = {
  ownedItems: number
  totalItems: number
  /** Owned items we could match to an Inducks issue */
  matchedIssues: number
  stories: number
  /** Newspaper strips, counted apart: one strip is not a story */
  strips: number
  pages: number
  artists: NamedCount[]
  writers: NamedCount[]
  characters: NamedCount[]
  /** Distinct people credited with art on your stories */
  artistCount: number
  decades: { decade: number; count: number }[]
  oldest: { title: string; date: string } | null
  series: SeriesStat[]
  completeSeries: number
  startedSeries: number
  variantsChosen: number
  /** How many of LTB 1–100 you own */
  ltbFirstHundred: number
  wishlistSize: number
  /** Stories per person, for the Barks and Rosa achievements */
  storiesBy: Record<string, number>
}

const CHUNK = 5000

async function inChunks<T, R>(values: T[], run: (part: T[]) => Promise<R[]>): Promise<R[]> {
  const out: R[] = []
  for (let i = 0; i < values.length; i += CHUNK) out.push(...(await run(values.slice(i, i + CHUNK))))
  return out
}

function longestRun(numbers: number[]): SeriesStat['longestRun'] {
  if (!numbers.length) return null
  const sorted = [...new Set(numbers)].sort((a, b) => a - b)
  let best = { from: sorted[0], to: sorted[0], length: 1 }
  let start = sorted[0]
  for (let i = 1; i <= sorted.length; i++) {
    if (i < sorted.length && sorted[i] === sorted[i - 1] + 1) continue
    const length = sorted[i - 1] - start + 1
    if (length > best.length) best = { from: start, to: sorted[i - 1], length }
    if (i < sorted.length) start = sorted[i]
  }
  return best
}

function top(counts: Map<string, number>, names: Map<string, { name: string; nameDe?: string | null }>, n: number): NamedCount[] {
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([code, count]) => ({ code, name: names.get(code)?.name ?? code, nameDe: names.get(code)?.nameDe ?? null, count }))
}

export async function collectorProfile(userId: string): Promise<CollectorProfile> {
  type ItemRow = { id: string; number: number | null; isOwned: boolean; customFields: string; sourceItemId: string | null; collectionId: string }
  const collections = (await prisma.collection.findMany({
    where: { userId },
    select: { id: true, name: true, recommendedCollectionId: true },
  })) as { id: string; name: string; recommendedCollectionId: string | null }[]
  const items = (await prisma.item.findMany({
    where: { collection: { userId } },
    select: { id: true, number: true, isOwned: true, customFields: true, sourceItemId: true, collectionId: true },
  })) as ItemRow[]
  // Wishlist: entries added by hand plus missing items from collections with auto sync
  const stored = (await prisma.wishlistItem.findMany({ where: { wishlist: { userId } }, select: { itemId: true } })) as { itemId: string | null }[]
  const storedIds = new Set(stored.map((w) => w.itemId).filter(Boolean))
  const auto = await autoWishlistEntries(userId)
  const wishlistSize = stored.length + auto.filter((a) => !storedIds.has(a.itemId)).length

  // Which Inducks series each collection follows
  const listIds = [...new Set(collections.map((c) => c.recommendedCollectionId).filter(Boolean))] as string[]
  const lists = (await prisma.recommendedCollection.findMany({ where: { id: { in: listIds } }, select: { id: true, inducksCode: true } })) as { id: string; inducksCode: string | null }[]
  const codeOfList = new Map(lists.map((l) => [l.id, l.inducksCode]))
  const codeOfCollection = new Map(collections.map((c) => [c.id, c.recommendedCollectionId ? codeOfList.get(c.recommendedCollectionId) ?? null : null]))

  // Every owned item as "publication + number"
  const owned = items.filter((i) => i.isOwned)
  const sourceIds = [...new Set(owned.map((i) => i.sourceItemId).filter(Boolean))] as string[]
  const sources = await inChunks(sourceIds, (part) =>
    prisma.recommendedItem.findMany({ where: { id: { in: part } }, select: { id: true, number: true, recommendedCollectionId: true } }) as Promise<{ id: string; number: number | null; recommendedCollectionId: string }[]>
  )
  const extraLists = [...new Set(sources.map((s) => s.recommendedCollectionId).filter((id) => !codeOfList.has(id)))]
  if (extraLists.length) {
    for (const l of (await prisma.recommendedCollection.findMany({ where: { id: { in: extraLists } }, select: { id: true, inducksCode: true } })) as { id: string; inducksCode: string | null }[]) codeOfList.set(l.id, l.inducksCode)
  }
  const sourceOf = new Map(sources.map((s) => [s.id, s]))

  let variantsChosen = 0
  const keyOfItem = new Map<string, string>() // item id -> "de/LTB|598"
  for (const item of owned) {
    let fields: { inducks?: string; coverVariant?: string } = {}
    try {
      fields = JSON.parse(item.customFields || '{}')
    } catch {}
    if (fields.coverVariant) variantsChosen++
    const direct = fields.inducks?.match(/^([a-z]+\/[A-Za-z0-9]+) (.+)$/)
    if (direct) {
      keyOfItem.set(item.id, `${direct[1]}|${direct[2]}`)
      continue
    }
    const source = item.sourceItemId ? sourceOf.get(item.sourceItemId) : undefined
    const code = source ? codeOfList.get(source.recommendedCollectionId) : codeOfCollection.get(item.collectionId)
    const number = source?.number ?? item.number
    if (code && number !== null && number !== undefined) keyOfItem.set(item.id, `${code}|${number}`)
  }

  // Issues behind those keys; content is stored for one variant, take the first that has entries
  const wanted = new Set(keyOfItem.values())
  const pubs = [...new Set([...wanted].map((k) => k.split('|')[0]))]
  const bases = [...new Set([...wanted].map((k) => k.split('|')[1]))]
  const issues = pubs.length
    ? ((await prisma.inducksIssue.findMany({
        where: { publicationCode: { in: pubs }, baseNumber: { in: bases } },
        select: { code: true, publicationCode: true, baseNumber: true, date: true, title: true, position: true },
        orderBy: { position: 'asc' },
      })) as { code: string; publicationCode: string; baseNumber: string | null; date: string | null; title: string | null; position: number }[]).filter((i) => wanted.has(`${i.publicationCode}|${i.baseNumber}`))
    : []
  const entries = await inChunks(
    issues.map((i) => i.code),
    (part) => prisma.inducksEntry.findMany({ where: { issueCode: { in: part } }, select: { issueCode: true, storyCode: true } }) as Promise<{ issueCode: string; storyCode: string }[]>
  )
  const entriesOf = new Map<string, string[]>()
  for (const e of entries) entriesOf.set(e.issueCode, [...(entriesOf.get(e.issueCode) ?? []), e.storyCode])
  const issuesOfKey = new Map<string, typeof issues>()
  for (const i of issues) {
    const k = `${i.publicationCode}|${i.baseNumber}`
    issuesOfKey.set(k, [...(issuesOfKey.get(k) ?? []), i])
  }

  const storyCopies = new Map<string, number>()
  const decadeCount = new Map<number, number>()
  let oldest: CollectorProfile['oldest'] = null
  let matchedIssues = 0
  for (const k of new Set(keyOfItem.values())) {
    const group = issuesOfKey.get(k)
    if (!group?.length) continue
    matchedIssues++
    const date = group.find((i) => i.date)?.date ?? null
    if (date) {
      const year = parseInt(date.slice(0, 4), 10)
      if (year > 1900) decadeCount.set(Math.floor(year / 10) * 10, (decadeCount.get(Math.floor(year / 10) * 10) ?? 0) + 1)
      if (!oldest || date < oldest.date) oldest = { title: `${group[0].publicationCode} ${k.split('|')[1]}`, date }
    }
    const withContent = group.find((i) => entriesOf.has(i.code))
    for (const s of withContent ? entriesOf.get(withContent.code)! : []) storyCopies.set(s, (storyCopies.get(s) ?? 0) + 1)
  }

  // Stories (not covers), their credits and characters
  const stories = await inChunks([...storyCopies.keys()], (part) =>
    prisma.inducksStory.findMany({ where: { code: { in: part }, kind: 'n' }, select: { code: true, pages: true } }) as Promise<{ code: string; pages: number | null }[]>
  )
  // Newspaper dailies and Sundays (YD, YS, ZD, ZS) are one strip each in Inducks
  const isStrip = (code: string) => /^(YD|YS|ZD|ZS) /.test(code)
  const strips = stories.filter((s) => isStrip(s.code)).length
  const storyCodes = stories.filter((s) => !isStrip(s.code)).map((s) => s.code)
  const pages = stories.filter((s) => !isStrip(s.code)).reduce((n, s) => n + (s.pages ?? 0), 0)
  const credits = await inChunks(storyCodes, (part) =>
    prisma.inducksCredit.findMany({ where: { storyCode: { in: part } }, select: { storyCode: true, personCode: true, role: true } }) as Promise<{ storyCode: string; personCode: string; role: string }[]>
  )
  const artistStories = new Map<string, Set<string>>()
  const writerStories = new Map<string, Set<string>>()
  const anyStories = new Map<string, Set<string>>()
  for (const c of credits) {
    const target = c.role === 'a' || c.role === 'i' ? artistStories : writerStories
    if (c.role !== 'i') target.set(c.personCode, (target.get(c.personCode) ?? new Set()).add(c.storyCode))
    anyStories.set(c.personCode, (anyStories.get(c.personCode) ?? new Set()).add(c.storyCode))
  }
  const appearances = await inChunks(storyCodes, (part) =>
    prisma.inducksAppearance.findMany({ where: { storyCode: { in: part } }, select: { characterCode: true } }) as Promise<{ characterCode: string }[]>
  )
  const characterCounts = new Map<string, number>()
  for (const a of appearances) characterCounts.set(a.characterCode, (characterCounts.get(a.characterCode) ?? 0) + 1)

  const size = (m: Map<string, Set<string>>) => new Map([...m].map(([k, v]) => [k, v.size]))
  const artistCounts = size(artistStories)
  const writerCounts = size(writerStories)
  const topPeople = [...new Set([...top(artistCounts, new Map(), 8), ...top(writerCounts, new Map(), 8)].map((p) => p.code))]
  const people = (await prisma.inducksPerson.findMany({ where: { code: { in: topPeople } }, select: { code: true, name: true } })) as { code: string; name: string }[]
  const personNames = new Map(people.map((p) => [p.code, { name: p.name }]))
  const topCharacters = top(characterCounts, new Map(), 8)
  const chars = (await prisma.inducksCharacter.findMany({ where: { code: { in: topCharacters.map((c) => c.code) } }, select: { code: true, name: true, nameDe: true } })) as { code: string; name: string; nameDe: string | null }[]
  const charNames = new Map(chars.map((c) => [c.code, { name: c.name, nameDe: c.nameDe }]))

  // Per collection: progress and the longest run of consecutive numbers
  const series: SeriesStat[] = collections.map((c) => {
    const own = items.filter((i) => i.collectionId === c.id)
    const ownedHere = own.filter((i) => i.isOwned)
    return {
      collectionId: c.id,
      name: c.name,
      inducksCode: codeOfCollection.get(c.id) ?? null,
      owned: ownedHere.length,
      total: own.length,
      percent: own.length ? Math.round((ownedHere.length / own.length) * 100) : 0,
      longestRun: longestRun(ownedHere.map((i) => i.number).filter((n): n is number => n !== null)),
    }
  })
  series.sort((a, b) => b.owned - a.owned)
  const ltbFirst = new Set(
    items.filter((i) => i.isOwned && codeOfCollection.get(i.collectionId) === 'de/LTB' && i.number !== null && i.number >= 1 && i.number <= 100).map((i) => i.number)
  )

  return {
    ownedItems: owned.length,
    totalItems: items.length,
    matchedIssues,
    stories: storyCodes.length,
    strips,
    pages,
    artists: top(artistCounts, personNames, 8),
    writers: top(writerCounts, personNames, 8),
    characters: topCharacters.map((c) => ({ ...c, name: charNames.get(c.code)?.name ?? c.code, nameDe: charNames.get(c.code)?.nameDe ?? null })),
    artistCount: artistCounts.size,
    decades: [...decadeCount.entries()].sort((a, b) => a[0] - b[0]).map(([decade, count]) => ({ decade, count })),
    oldest,
    series,
    completeSeries: series.filter((s) => s.total > 0 && s.owned === s.total).length,
    startedSeries: series.filter((s) => s.owned > 0).length,
    variantsChosen,
    ltbFirstHundred: ltbFirst.size,
    wishlistSize,
    storiesBy: Object.fromEntries([...anyStories].map(([k, v]) => [k, v.size])),
  }
}
