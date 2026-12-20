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
      issueCount: list.length,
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
  await prisma.$transaction(
    async (tx: Prisma.TransactionClient) => {
      await tx.inducksIssue.deleteMany({ where: { publication: { country } } })
      await tx.inducksPublication.deleteMany({ where: { country, code: { notIn: pubData.map((p) => p.code) } } })
      for (const p of pubData) {
        await tx.inducksPublication.upsert({ where: { code: p.code }, create: p, update: p })
      }
      for (let i = 0; i < issueData.length; i += 2000) {
        await tx.inducksIssue.createMany({ data: issueData.slice(i, i + 2000), skipDuplicates: true })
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

  return { publications: pubData.length, issues: issueData.length, linkedLtbLists, listsUpdated }
}

type IssueRow = { code: string; number: string; sortNumber: number | null; position: number; title: string | null; date: string | null; pages: number | null; price: string | null }

function itemFromIssue(issue: IssueRow, seriesTitle: string, publisher: string | null) {
  const plain = /^\d+$/.test(issue.number)
  const name = issue.title || `${seriesTitle} ${issue.number}`
  return {
    name: plain ? name : `${name} (${issue.number})`,
    number: plain ? issue.sortNumber : issue.sortNumber ?? issue.position,
    sourceUrl: `inducks:${issue.code}`,
    customFields: JSON.stringify({
      ...(publisher ? { publisher } : {}),
      ...(issue.date && /^\d{4}-\d{2}-\d{2}$/.test(issue.date) ? { releaseDate: issue.date } : {}),
      inducks: issue.code,
    }),
  }
}

async function addMissingIssues(recId: string, code: string, today: string): Promise<number> {
  const pub = await prisma.inducksPublication.findUnique({ where: { code }, include: { issues: { orderBy: { position: 'asc' } } } })
  if (!pub) return 0
  const have = new Set(
    (await prisma.recommendedItem.findMany({ where: { recommendedCollectionId: recId }, select: { sourceUrl: true } })).map((i: { sourceUrl: string | null }) => i.sourceUrl)
  )
  const fresh = (pub.issues as IssueRow[]).filter((i) => isReleased(i.date, today) && !have.has(`inducks:${i.code}`))
  if (!fresh.length) return 0
  await prisma.recommendedItem.createMany({
    data: fresh.map((i) => ({ recommendedCollectionId: recId, ...itemFromIssue(i, pub.title, pub.publisher) })),
    skipDuplicates: true,
  })
  return fresh.length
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
