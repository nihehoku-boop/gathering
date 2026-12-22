import { NextRequest, NextResponse } from 'next/server'
import { importInducks } from '@/lib/inducks'
import { revalidateTag } from 'next/cache'
import { CATALOG_TAG } from '@/lib/series-data'
import { logger } from '@/lib/logger'

/**
 * Daily refresh of the German series and issues from the Inducks export
 * (vercel.json "crons"). Lists made from a series get their new issues.
 */
export const maxDuration = 300
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret || request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const lines: string[] = []
  try {
    const report = await importInducks({ log: (line) => lines.push(line) })
    // Series, artist, character and story pages show the new data on their next visit
    revalidateTag(CATALOG_TAG, 'max')
    logger.info('[Inducks cron] done', report)
    return NextResponse.json({ ok: true, ...report, log: lines })
  } catch (error) {
    logger.error('[Inducks cron] failed', error)
    return NextResponse.json({ ok: false, log: lines }, { status: 500 })
  }
}
