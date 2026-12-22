import { NextRequest, NextResponse } from 'next/server'
import { importInducksStories } from '@/lib/inducks-stories'
import { logger } from '@/lib/logger'
import { revalidateTag } from 'next/cache'
import { CATALOG_TAG } from '@/lib/series-data'

/**
 * Weekly refresh of stories, artists and characters in German issues
 * (vercel.json "crons"). Runs after the daily issue import on Sundays.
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
    const report = await importInducksStories({ log: (line) => lines.push(line) })
    revalidateTag(CATALOG_TAG, 'max')
    logger.info('[Inducks stories cron] done', report)
    return NextResponse.json({ ok: true, ...report, log: lines })
  } catch (error) {
    logger.error('[Inducks stories cron] failed', error)
    return NextResponse.json({ ok: false, log: lines }, { status: 500 })
  }
}
