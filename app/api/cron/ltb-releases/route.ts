import { NextRequest, NextResponse } from 'next/server'
import { importAllLtbLists } from '@/lib/ltb-import'
import { logger } from '@/lib/logger'
import { revalidateTag } from 'next/cache'
import { CATALOG_TAG } from '@/lib/series-data'

/**
 * Daily check for new Lustiges Taschenbuch volumes (vercel.json "crons").
 *
 * Reads the newest page of every LTB series on lustiges-taschenbuch.de, adds
 * volumes that are out and missing from our ready-made lists, copies their
 * covers to Cloudinary and pushes them to every collection made from a list.
 * Volumes announced for a later date are picked up once they are out.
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
    // A cap keeps one run well inside the time limit; the rest follows next day
    const reports = await importAllLtbLists({ limit: 40, log: (line) => lines.push(line) })
    const changed = reports.filter((r) => r.added || r.created || r.linkedExisting)
    // New volumes or covers: series pages pick them up on their next visit
    if (changed.length) revalidateTag(CATALOG_TAG, 'max')
    logger.info('[LTB cron] done', { changed: changed.length, lines })
    return NextResponse.json({
      ok: true,
      lists: reports.length,
      changed: changed.map((r) => ({ list: r.name, added: r.added, created: r.created, pushed: r.propagated })),
      log: lines,
    })
  } catch (error) {
    logger.error('[LTB cron] failed', error)
    return NextResponse.json({ ok: false, log: lines }, { status: 500 })
  }
}
