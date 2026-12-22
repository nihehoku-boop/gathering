import { NextRequest, NextResponse } from 'next/server'
import { logger } from '@/lib/logger'
import { runBackup } from '@/lib/backup'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

/**
 * Nightly backup (vercel.json, 2:00 UTC): users, collections, wishlists and lists,
 * encrypted, into Cloudinary. Restore with scripts/restore-backup.ts.
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret || request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  try {
    const result = await runBackup()
    logger.info('[Backup Cron] Stored backup', result)
    return NextResponse.json({ ok: true, ...result })
  } catch (error) {
    // Logged as an error so Sentry raises it: a silent backup failure is the worst kind
    logger.error('[Backup Cron] Backup failed', error)
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : 'Backup failed' }, { status: 500 })
  }
}
