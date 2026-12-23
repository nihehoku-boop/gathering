import { prisma } from '@/lib/prisma'
import { unstable_cache } from 'next/cache'
import { codeToSlug, groupVariants } from '@/lib/inducks'
import { COVER_CREDITS } from '@/lib/cover-credits'
import { REISSUED_PUB, REISSUE_PUB, originalCover, reissueCode } from '@/lib/ltb-reissues'
import { reissueCovers } from '@/lib/reissue-covers'

// Shared by the series API routes and the server-rendered series pages,
// so search engines get the full list in the HTML instead of an empty shell.
//
// The catalogue only changes when the import crons run, so both are kept in Next's data
// cache (shared by all server instances on Vercel) and the crons clear CATALOG_TAG.
// Only "does this user collect it" is asked live.

/** Cleared by the Inducks and list crons after an import */
export const CATALOG_TAG = 'inducks'

export type SeriesSummary = {
  slug: string
  code: string
  title: string
  kind: string
  category: string | null
  publisher: string | null
  issueCount: number
  firstYear: string | null
  firstDate: string | null
  lastYear: string | null
  active: boolean
  popularity: number
  collectors: number
  listId: string | null
  coverImage: string | null
}

/** All German series from Inducks, with our ready-made list where there is one */
/** Cleared when a series gets its ready-made list, which changes the list's cover and link */
export const SERIES_LIST_TAG = 'series-list'
export const seriesTag = (code: string) => `series:${code}`

export const getSeriesSummaries = unstable_cache(loadSeriesSummaries, ['series-summaries-v1'], { revalidate: 3600, tags: [CATALOG_TAG, SERIES_LIST_TAG] })

async function loadSeriesSummaries(): Promise<SeriesSummary[]> {
  const [pubs, lists] = await Promise.all([
    prisma.inducksPublication.findMany({ where: { country: 'de', issueCount: { gt: 0 } }, orderBy: { popularity: 'desc' } }),
    prisma.recommendedCollection.findMany({ where: { inducksCode: { not: null } }, orderBy: { createdAt: 'desc' }, select: { id: true, inducksCode: true, coverImage: true } }),
  ])
  type ListRef = { id: string; inducksCode: string | null; coverImage: string | null }
  const listBy = new Map<string | null, ListRef>(lists.map((l: ListRef) => [l.inducksCode, l]))
  const data: SeriesSummary[] = pubs.map((p: { code: string; title: string; kind: string; category: string | null; publisher: string | null; issueCount: number; firstDate: string | null; lastDate: string | null; active: boolean; popularity: number; collectors: number }) => {
    const list = listBy.get(p.code)
    return {
      slug: codeToSlug(p.code),
      code: p.code,
      title: p.title,
      kind: p.kind,
      category: p.category,
      publisher: p.publisher,
      issueCount: p.issueCount,
      firstYear: p.firstDate?.slice(0, 4) ?? null,
      firstDate: p.firstDate,
      lastYear: p.lastDate?.slice(0, 4) ?? null,
      active: p.active,
      popularity: p.popularity,
      collectors: p.collectors,
      listId: list?.id ?? null,
      coverImage: list?.coverImage ?? null,
    }
  })
  return data
}

/** One series with all its issues, and whether this user already collects it */
export async function getSeriesDetail(code: string, userId?: string | null) {
  const data = await getSeriesCatalogEntry(code)
  if (!data) return null
  const mine = userId && data.listId
    ? await prisma.collection.findFirst({ where: { userId, recommendedCollectionId: data.listId }, select: { id: true } })
    : null
  return { ...data, myCollectionId: (mine?.id as string | undefined) ?? null }
}

/** The public part of a series page, the same for everybody */
export const getSeriesCatalogEntry = (code: string) =>
  unstable_cache(loadSeriesCatalogEntry, ['series-detail-v2', code], { revalidate: 86400, tags: [CATALOG_TAG, seriesTag(code)] })(code)

async function loadSeriesCatalogEntry(code: string) {
  const pub = await prisma.inducksPublication.findUnique({ where: { code }, include: { issues: { orderBy: { position: 'asc' } } } })
  if (!pub) return null

  const list = await prisma.recommendedCollection.findFirst({
    where: { inducksCode: code },
    orderBy: { createdAt: 'asc' },
    select: { id: true, coverImage: true, items: { select: { sourceUrl: true, number: true, image: true } } },
  })
  // Covers from the list: items made from Inducks know their issue, our LTB lists match by number
  const coverByNumber = new Map<number, string>()
  const coverByBase = new Map<string, string>()
  const prefix = `inducks:${code}#`
  for (const item of list?.items ?? []) {
    if (!item.image) continue
    if (item.sourceUrl?.startsWith(prefix)) coverByBase.set(item.sourceUrl.slice(prefix.length), item.image)
    else if (item.number !== null) coverByNumber.set(item.number, item.image)
  }

  // The LTB reissues of 1997 to 2008 are shown as one more cover of the original volume
  type Reissue = { code: string; title: string | null; date: string | null; pages: number | null; price: string | null; comment: string | null; printRun: string | null }
  const reissues = new Map<string, Reissue>()
  const reissueCover = code === REISSUED_PUB ? await reissueCovers() : new Map<string, string>()
  if (code === REISSUED_PUB) {
    const rows = (await prisma.inducksIssue.findMany({
      where: { publicationCode: REISSUE_PUB },
      select: { code: true, number: true, title: true, date: true, pages: true, price: true, comment: true, printRun: true },
    })) as (Reissue & { number: string })[]
    for (const r of rows) reissues.set(r.code, r)
  }

  return {
    code: pub.code,
    title: pub.title,
    kind: pub.kind,
    category: pub.category,
    publisher: pub.publisher,
    issueCount: pub.issueCount,
    firstDate: pub.firstDate,
    lastDate: pub.lastDate,
    active: pub.active,
    listId: list?.id ?? null,
    coverImage: list?.coverImage ?? null,
    coverCredit: COVER_CREDITS[code] ?? null,
    issues: groupVariants(pub.issues as Parameters<typeof groupVariants>[0]).map((g) => ({
      base: g.base,
      // For LTB volumes whose list shows the reissue, the original picture stands for the regular edition
      cover: originalCover(g.issues[0]?.code) ?? coverByBase.get(g.base) ?? (/^\d+$/.test(g.base) ? coverByNumber.get(Number(g.base)) ?? null : null),
      variants: g.issues.map((i) => {
        const full = i as typeof i & { comment: string | null; printRun: string | null }
        return {
          code: i.code,
          number: i.number,
          variant: i.variant,
          title: i.title,
          date: i.date,
          pages: i.pages,
          price: i.price,
          comment: full.comment,
          printRun: full.printRun,
          image: null as string | null,
          reissue: false,
        }
      }).concat(
        ((r) =>
          r
            ? [{ code: r.code, number: g.base, variant: null, title: r.title, date: r.date, pages: r.pages, price: r.price, comment: r.comment, printRun: r.printRun, image: reissueCover.get(g.base) ?? null, reissue: true }]
            : [])(reissues.get(reissueCode(code, g.base) ?? ''))
      ),
    })),
  }
}

export type SeriesDetailData = NonNullable<Awaited<ReturnType<typeof getSeriesDetail>>>
