import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { serverCache } from '@/lib/server-cache'
import { codeToSlug } from '@/lib/inducks'

export const dynamic = 'force-dynamic'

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
export async function GET() {
  const cacheKey = 'series:de:all'
  const cached = serverCache.get<SeriesSummary[]>(cacheKey)
  if (cached) return NextResponse.json(cached)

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
  serverCache.set(cacheKey, data, 10 * 60 * 1000)
  const res = NextResponse.json(data)
  res.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600')
  return res
}
