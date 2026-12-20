/**
 * Inducks import: German Disney comic publications and their issues.
 *
 * The data presented here is based on information from the freely available
 * Inducks database (inducks.org). Licence: https://inducks.org/inducks/COPYING
 * We use the data only; cover scans are not part of the licence and are not used.
 */
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { propagateRecommendedCollection } from '@/lib/recommended-sync'
import { splitVariant } from '@/lib/inducks-shared'

export { INDUCKS_CREDIT, INDUCKS_URL, codeToSlug, slugToCode } from '@/lib/inducks-shared'
const ISV = 'https://inducks.org/inducks/isv/'
const USER_AGENT = 'colletro-data-import (+https://www.colletro.com)'

/** Our LTB lists, which have covers from the publisher, and the Inducks publication each covers */
export const LTB_TO_INDUCKS: Record<string, string> = {
  ltb: 'de/LTB',
  'ltb-enten-edition': 'de/LTBE',
  'ltb-spezial': 'de/LTBSP',
  'ltb-premium': 'de/LTBPR',
  'ltb-premium-plus': 'de/LTBPRP',
  'ltb-ultimate-phantomias': 'de/LTBUP',
  'ltb-phantomias-collection': 'de/LTBPC',
  'ltb-maus-edition': 'de/LTBM',
  'ltb-crime': 'de/LTBCR',
  'ltb-young-comics': 'de/LTBYC',
  'ltb-abenteuer': 'de/LTBAT',
  'ltb-classic-edition': 'de/LTBCE',
  'ltb-sondereditionen': 'de/LTBSE',
  'ltb-entenhausen-stars': 'de/LTBEHS',
  'ltb-weihnachten': 'de/LTBSB',
  'ltb-ostern': 'de/LTBOS',
  'ltb-sommer': 'de/LTBSO',
  'ltb-halloween': 'de/LTBHA',
  'ltb-winter': 'de/LTBW',
  'ltb-advent': 'de/LTBAV',
  'ltb-nikolaus': 'de/LTBNL',
  'ltb-royal': 'de/LTBRO',
  'ltb-collection': 'de/LTBCO',
  'ltb-praesentiert': 'de/LTBPS',
  'ltb-english': 'de/LTBENG',
  'ltb-mini-pocket': 'de/LTBMP',
  'ltb-extra': 'de/LTBX',
  'ltb-exklusiv': 'de/LTBEX',
  'ltb-mundart': 'de/LTBMU',
  'ltb-ducktales': 'de/LTBDT',
  'ltb-fantasy': 'de/LTBFY',
  'ltb-fantasy-entenhausen': 'de/LTBFYE',
  'ltb-history': 'de/LTBHI',
  'ltb-galaxy': 'de/LTBGA',
  'ltb-space': 'de/LTBSC',
  'ltb-weltreise': 'de/LTBWR',
  'ltb-europareise': 'de/LTBER',
  'ltb-mystery': 'de/LTBMY',
  'ltb-geschenk': 'de/LTBG',
  'ltb-sommerspiele': 'de/LTBSS',
  'ltb-sonderband': 'de/LTBSBM',
  'ltb-freizeit': 'de/LTBBA',
  'ltb-kleine-helden': 'de/LTBKH',
  'ltb-musical': 'de/LTBMUS',
  'ltb-heavy-metal': 'de/LTBHM',
}

export type SeriesKind = 'pocket' | 'magazine' | 'album' | 'oneshot' | 'other'

/** Categories that are not Disney comics for collectors: left out entirely */
const SKIP_CATEGORY = /Non-Disney|Sekundärliteratur|Fanzeitschrift|Zeitung|LP Hülle|Testausgabe/i

export function kindOf(category: string | undefined): SeriesKind {
  if (!category) return 'other'
  if (/Taschenbuch|pocket/i.test(category)) return 'pocket'
  if (/Heft|magazine/i.test(category)) return 'magazine'
  if (/Album|Paperback|Buch \/ book/i.test(category)) return 'album'
  if (/einmalige|one-shot/i.test(category)) return 'oneshot'
  return 'other'
}


async function fetchTable(name: string): Promise<Record<string, string>[]> {
  const res = await fetch(`${ISV}inducks_${name}.isv`, { headers: { 'User-Agent': USER_AGENT }, cache: 'no-store' })
  if (!res.ok) throw new Error(`Inducks ${name}: HTTP ${res.status}`)
  const text = await res.text()
  const lines = text.split('\n')
  const header = lines[0].split('^')
  const rows: Record<string, string>[] = []
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i]) continue
    const parts = lines[i].split('^')
    const row: Record<string, string> = {}
    for (let j = 0; j < header.length; j++) if (header[j]) row[header[j]] = parts[j] ?? ''
    rows.push(row)
  }
  return rows
}

const cleanDate = (d: string | undefined) => (d && !d.startsWith('9999') ? d : null)
const toInt = (v: string | undefined) => {
  const n = v ? parseInt(v, 10) : NaN
  return Number.isFinite(n) ? n : null
}

/** Release dates in the future are announced issues */
const isReleased = (date: string | null, today: string) => !date || date.slice(0, 10) <= today

export type InducksImportReport = {
  publications: number
  issues: number
  linkedLtbLists: number
  listsUpdated: { name: string; added: number }[]
}

/**
 * Pulls the day's Inducks export and replaces the stored publications and
 * issues of one country. Lists made from Inducks series get their new issues,
 * which also reaches the users who added them.
 */
export async function loadInducksData(country: string, log: (m: string) => void) {
  const prefix = `${country}/`
  log('Downloading publications')
  const [publications, categories] = await Promise.all([fetchTable('publication'), fetchTable('publicationcategory')])
  const categoryOf = new Map(categories.filter((r) => r.publicationcode?.startsWith(prefix)).map((r) => [r.publicationcode, r.category]))
  const pubs = publications.filter((p) => p.countrycode === country && !SKIP_CATEGORY.test(categoryOf.get(p.publicationcode) ?? ''))
  const pubCodes = new Set(pubs.map((p) => p.publicationcode))

  log('Downloading issues')
  const [issueRows, jobs] = await Promise.all([fetchTable('issue'), fetchTable('publishingjob')])
  const issues = issueRows.filter((i) => pubCodes.has(i.publicationcode))
  const publisherVotes = new Map<string, Map<string, number>>()
  const issuePub = new Map(issues.map((i) => [i.issuecode, i.publicationcode]))
  for (const j of jobs) {
    const pc = issuePub.get(j.issuecode)
    if (!pc) continue
    const votes = publisherVotes.get(pc) ?? new Map<string, number>()
    votes.set(j.publisherid, (votes.get(j.publisherid) ?? 0) + 1)
    publisherVotes.set(pc, votes)
  }

  // Order issues: by date, then by number as printed
  const byPub = new Map<string, Record<string, string>[]>()
  for (const i of issues) {
    const list = byPub.get(i.publicationcode) ?? []
    list.push(i)
    byPub.set(i.publicationcode, list)
  }
  const today = new Date().toISOString().slice(0, 10)
  const cutoff = new Date(Date.now() - 548 * 86400000).toISOString().slice(0, 10)

  const pubData = pubs.map((p) => {
    const list = byPub.get(p.publicationcode) ?? []
    const dates = list.map((i) => cleanDate(i.filledoldestdate)).filter((d): d is string => !!d).sort()
    const votes = [...(publisherVotes.get(p.publicationcode) ?? new Map()).entries()].sort((a, b) => b[1] - a[1])
    const category = categoryOf.get(p.publicationcode) || null
    return {
      code: p.publicationcode,
      country,
      title: p.title.trim(),
      category,
      kind: kindOf(category ?? undefined),
      publisher: votes[0]?.[0] ?? null,
      issueCount: new Set(list.map((i) => splitVariant(i.issuenumber.trim()).base)).size, // cover variants count once
      firstDate: dates[0] ?? null,
      lastDate: dates[dates.length - 1] ?? null,
      active: !!dates.length && dates[dates.length - 1] >= cutoff,
    }
  })

  const issueData = [...byPub.entries()].flatMap(([, list]) => {
    const sorted = [...list].sort((a, b) => {
      const na = toInt(a.issuenumber), nb = toInt(b.issuenumber)
      if (na !== null && nb !== null && na !== nb) return na - nb
      const da = cleanDate(a.filledoldestdate) ?? '', db = cleanDate(b.filledoldestdate) ?? ''
      if (da !== db) return da < db ? -1 : 1
      return a.issuenumber.localeCompare(b.issuenumber, 'de', { numeric: true })
    })
    return sorted.map((i, index) => ({
      code: i.issuecode,
      publicationCode: i.publicationcode,
      number: i.issuenumber.trim(),
      baseNumber: splitVariant(i.issuenumber.trim()).base,
      variant: splitVariant(i.issuenumber.trim()).variant,
      comment: i.issuecomment?.replace(/^\[|\]$/g, '').trim() || null,
      printRun: i.printrun?.trim() || null,
      sortNumber: toInt(i.issuenumber),
      position: index + 1,
      title: i.title?.trim() || null,
      date: cleanDate(i.oldestdate) ?? cleanDate(i.filledoldestdate),
      pages: toInt(i.pages),
      price: /\d/.test(i.price ?? '') ? i.price.trim() : null,
    }))
  })

  return { pubData, issueData, pubCodes, today }
}

export async function importInducks({ country = 'de', log = console.log }: { country?: string; log?: (m: string) => void } = {}): Promise<InducksImportReport> {
  const { pubData, issueData, pubCodes, today } = await loadInducksData(country, log)
  log(`Storing ${pubData.length} publications and ${issueData.length} issues`)
  // Keep when we first saw each issue, for the weekly release notes
  const seen = new Map<string, Date>(
    ((await prisma.inducksIssue.findMany({ where: { publication: { country } }, select: { code: true, firstSeen: true } })) as { code: string; firstSeen: Date }[]).map(
      (i) => [i.code, i.firstSeen]
    )
  )
  const now = new Date()
  const issueRows = issueData.map((i) => ({ ...i, firstSeen: seen.get(i.code) ?? now }))
  await prisma.$transaction(
    async (tx: Prisma.TransactionClient) => {
      await tx.inducksIssue.deleteMany({ where: { publication: { country } } })
      await tx.inducksPublication.deleteMany({ where: { country, code: { notIn: pubData.map((p) => p.code) } } })
      for (const p of pubData) {
        await tx.inducksPublication.upsert({ where: { code: p.code }, create: p, update: p })
      }
      for (let i = 0; i < issueRows.length; i += 2000) {
        await tx.inducksIssue.createMany({ data: issueRows.slice(i, i + 2000), skipDuplicates: true })
      }
    },
    { timeout: 240000, maxWait: 20000 }
  )

  // Point our LTB lists at their Inducks publication
  let linkedLtbLists = 0
  for (const [key, code] of Object.entries(LTB_TO_INDUCKS)) {
    if (!pubCodes.has(code)) continue
    const r = await prisma.recommendedCollection.updateMany({ where: { sourceKey: key, inducksCode: null }, data: { inducksCode: code } })
    linkedLtbLists += r.count
  }

  // Lists made from Inducks series: add issues that have come out since
  const listsUpdated: InducksImportReport['listsUpdated'] = []
  const inducksLists = await prisma.recommendedCollection.findMany({
    where: { sourceKey: { startsWith: 'inducks:' } },
    select: { id: true, name: true, inducksCode: true },
  })
  for (const list of inducksLists) {
    if (!list.inducksCode) continue
    const added = await addMissingIssues(list.id, list.inducksCode, today)
    if (added > 0) {
      listsUpdated.push({ name: list.name, added })
      await propagateRecommendedCollection(list.id)
    }
  }

  await updatePopularity(country, pubData, log)

  return { publications: pubData.length, issues: issueData.length, linkedLtbLists, listsUpdated }
}

/** German Wikipedia articles of Inducks publications, from Wikidata (P4480 = Inducks publication ID) */
async function fetchWikiArticles(country: string): Promise<Map<string, string>> {
  const query = `SELECT ?id ?article WHERE { ?item wdt:P4480 ?id . FILTER(STRSTARTS(?id, "${country}/")) ?article schema:about ?item ; schema:isPartOf <https://de.wikipedia.org/> . }`
  const res = await fetch(`https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}`, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/sparql-results+json' },
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`Wikidata: HTTP ${res.status}`)
  const data = (await res.json()) as { results: { bindings: { id: { value: string }; article: { value: string } }[] } }
  return new Map(data.results.bindings.map((b) => [b.id.value, b.article.value]))
}

async function fetchPageViews(articleUrl: string): Promise<number | null> {
  const title = articleUrl.split('/wiki/')[1]
  if (!title) return null
  const end = new Date()
  const start = new Date(end.getFullYear() - 1, end.getMonth(), 1)
  const ymd = (d: Date) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}01`
  const res = await fetch(
    `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/de.wikipedia/all-access/user/${title}/monthly/${ymd(start)}/${ymd(end)}`,
    { headers: { 'User-Agent': USER_AGENT }, cache: 'no-store' }
  )
  if (!res.ok) return null
  const data = (await res.json()) as { items?: { views: number }[] }
  return (data.items ?? []).reduce((sum, i) => sum + i.views, 0)
}

/**
 * Ranking for "most popular". Inducks has no sales figures, so this mixes
 * how well known a series is (Wikipedia page views), how many people collect
 * it here, and its size and lifetime. Logarithms keep one signal from
 * drowning the others.
 */
export function popularityScore(p: { code: string; wikiViews: number | null; collectors: number; issueCount: number; firstDate: string | null; lastDate: string | null; active: boolean; kind: string }) {
  const years = p.firstDate ? Math.max(1, Number((p.lastDate ?? p.firstDate).slice(0, 4)) - Number(p.firstDate.slice(0, 4)) + 1) : 1
  const isLtb = /^[a-z]+\/LTB/.test(p.code)
  const startedRecently = !!p.firstDate && Number(p.firstDate.slice(0, 4)) >= 2020
  return (
    3 * Math.log10(1 + (p.wikiViews ?? 0)) +
    4 * Math.log10(1 + p.collectors) +
    2 * Math.log10(1 + p.issueCount) +
    1.5 * Math.log10(1 + years) +
    (p.active ? 3 : 0) +
    // What collectors buy today: the running Lustiges Taschenbuch lines and new series
    (p.active && isLtb ? 6 : 0) +
    (startedRecently ? 3 : 0) +
    (p.kind === 'pocket' || p.kind === 'magazine' ? 0.5 : 0)
  )
}

async function updatePopularity(country: string, pubData: { code: string; issueCount: number; firstDate: string | null; lastDate: string | null; active: boolean; kind: string }[], log: (m: string) => void) {
  let wiki = new Map<string, { url: string; views: number | null }>()
  try {
    const articles = await fetchWikiArticles(country)
    for (const [code, url] of articles) {
      wiki.set(code, { url, views: await fetchPageViews(url).catch(() => null) })
      await new Promise((r) => setTimeout(r, 300)) // Wikimedia asks clients to go slowly
    }
    log(`Wikipedia: ${wiki.size} series with an article`)
  } catch (error) {
    // Keep last run's numbers when Wikidata is down
    log(`Wikipedia skipped: ${(error as Error).message}`)
    const stored = await prisma.inducksPublication.findMany({ where: { country, wikiUrl: { not: null } }, select: { code: true, wikiUrl: true, wikiViews: true } })
    wiki = new Map(stored.map((s: { code: string; wikiUrl: string | null; wikiViews: number | null }) => [s.code, { url: s.wikiUrl!, views: s.wikiViews }]))
  }

  // Distinct users per series, through the ready-made list their collection came from
  const lists = await prisma.recommendedCollection.findMany({ where: { inducksCode: { not: null } }, select: { id: true, inducksCode: true } })
  const codeOfList = new Map<string, string>(lists.map((l: { id: string; inducksCode: string | null }) => [l.id, l.inducksCode!]))
  const owners = await prisma.collection.findMany({
    where: { recommendedCollectionId: { in: [...codeOfList.keys()] } },
    select: { userId: true, recommendedCollectionId: true },
  })
  const users = new Map<string, Set<string>>()
  for (const o of owners as { userId: string; recommendedCollectionId: string | null }[]) {
    const code = codeOfList.get(o.recommendedCollectionId!)
    if (!code) continue
    const set = users.get(code) ?? new Set<string>()
    set.add(o.userId)
    users.set(code, set)
  }

  for (const p of pubData) {
    const w = wiki.get(p.code)
    const collectors = users.get(p.code)?.size ?? 0
    await prisma.inducksPublication.update({
      where: { code: p.code },
      data: {
        wikiUrl: w?.url ?? null,
        wikiViews: w?.views ?? null,
        collectors,
        popularity: popularityScore({ ...p, wikiViews: w?.views ?? null, collectors }),
      },
    })
  }
}

type IssueRow = {
  code: string
  number: string
  baseNumber: string | null
  variant: string | null
  sortNumber: number | null
  position: number
  title: string | null
  date: string | null
  pages: number | null
  price: string | null
}

/** Issues of one publication, cover variants folded into one entry per number */
export function groupVariants<T extends IssueRow>(issues: T[]): { base: string; issues: T[] }[] {
  const groups = new Map<string, T[]>()
  for (const issue of issues) {
    const base = issue.baseNumber ?? issue.number
    const list = groups.get(base) ?? []
    list.push(issue)
    groups.set(base, list)
  }
  return [...groups.entries()].map(([base, list]) => ({
    base,
    // the regular issue first: no letter, then A, B, C
    issues: list.sort((a, b) => (a.variant ?? '').localeCompare(b.variant ?? '')),
  }))
}

function itemFromGroup(group: { base: string; issues: IssueRow[] }, pubCode: string, seriesTitle: string, publisher: string | null) {
  const main = group.issues[0]
  const plain = /^\d+$/.test(group.base)
  const name = main.title || `${seriesTitle} ${group.base}`
  const letters = group.issues.map((i) => i.variant).filter(Boolean)
  return {
    name: plain ? name : `${name} (${group.base})`,
    number: plain ? Number(group.base) : main.sortNumber ?? main.position,
    notes: group.issues.length > 1 ? `Cover-Varianten: ${group.issues.map((i) => i.variant ?? '–').join(', ')}` : null,
    sourceUrl: `inducks:${pubCode}#${group.base}`,
    customFields: JSON.stringify({
      ...(publisher ? { publisher } : {}),
      ...(main.date && /^\d{4}-\d{2}-\d{2}$/.test(main.date) ? { releaseDate: main.date } : {}),
      ...(letters.length ? { variants: letters.join(', ') } : {}),
      inducks: `${pubCode} ${group.base}`,
    }),
  }
}

async function addMissingIssues(recId: string, code: string, today: string): Promise<number> {
  const pub = await prisma.inducksPublication.findUnique({ where: { code }, include: { issues: { orderBy: { position: 'asc' } } } })
  if (!pub) return 0
  const have = new Set(
    (await prisma.recommendedItem.findMany({ where: { recommendedCollectionId: recId }, select: { sourceUrl: true } })).map((i: { sourceUrl: string | null }) => i.sourceUrl)
  )
  const groups = groupVariants(pub.issues as IssueRow[]).filter((g) => isReleased(g.issues[0].date, today) && !have.has(`inducks:${code}#${g.base}`))
  if (!groups.length) return 0
  await prisma.recommendedItem.createMany({
    data: groups.map((g) => ({ recommendedCollectionId: recId, ...itemFromGroup(g, code, pub.title, pub.publisher) })),
    skipDuplicates: true,
  })
  return groups.length
}

/**
 * The ready-made list for an Inducks publication: our LTB list with covers
 * when there is one, else a list made from the Inducks issues on first use.
 */
export async function ensureSeriesList(code: string): Promise<{ id: string } | null> {
  const linked = await prisma.recommendedCollection.findFirst({ where: { inducksCode: code }, orderBy: { createdAt: 'asc' }, select: { id: true } })
  if (linked) return linked
  const pub = await prisma.inducksPublication.findUnique({ where: { code } })
  if (!pub) return null
  const years = [pub.firstDate?.slice(0, 4), pub.active ? '' : pub.lastDate?.slice(0, 4)]
  const span = years[0] ? (years[1] && years[1] !== years[0] ? `${years[0]}–${years[1]}` : pub.active ? `${years[0]}–` : years[0]) : ''
  try {
    const list = await prisma.recommendedCollection.create({
      data: {
        name: pub.title,
        description: [pub.publisher, span].filter(Boolean).join(', ') || null,
        category: 'Comics',
        template: 'comic-book',
        tags: JSON.stringify(['Disney']),
        isPublic: false,
        sourceKey: `inducks:${code}`,
        inducksCode: code,
        coverImageFit: 'contain',
      },
      select: { id: true },
    })
    await addMissingIssues(list.id, code, new Date().toISOString().slice(0, 10))
    return list
  } catch {
    // Two people adding the same series at once: sourceKey is unique, so the other request made it
    return prisma.recommendedCollection.findFirst({ where: { inducksCode: code }, orderBy: { createdAt: 'asc' }, select: { id: true } })
  }
}
