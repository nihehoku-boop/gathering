import { NextResponse } from 'next/server'
import { getSeriesSummaries } from '@/lib/series-data'

export const dynamic = 'force-dynamic'

export type { SeriesSummary } from '@/lib/series-data'

/** All German series from Inducks, with our ready-made list where there is one */
export async function GET() {
  const res = NextResponse.json(await getSeriesSummaries())
  res.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600')
  return res
}
