import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { invalidateCollectionCaches } from '@/lib/server-cache'
import { checkAllAchievements } from '@/lib/achievement-checker'
import { withRateLimit } from '@/lib/rate-limit-middleware'
import { rateLimitConfigs } from '@/lib/rate-limit'
import { logger } from '@/lib/logger'
import { IMPORT_MAX_CHARS, importSeriesText } from '@/lib/series-import'

/**
 * Reads a hand-written list of series and issue numbers. Without commit it
 * only reports what it found; with commit it marks those issues as owned,
 * adding the series to the account where needed.
 */
async function handler(request: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json().catch(() => null)
  const text = typeof body?.text === 'string' ? body.text : ''
  if (!text.trim()) return NextResponse.json({ error: 'No text' }, { status: 400 })
  if (text.length > IMPORT_MAX_CHARS) return NextResponse.json({ error: 'Too long' }, { status: 413 })

  try {
    const commit = body?.commit === true
    const result = await importSeriesText(session.user.id, text, commit)
    if (commit) {
      invalidateCollectionCaches(null, session.user.id)
      const newlyUnlockedAchievements = result.marked ? await checkAllAchievements(session.user.id) : []
      return NextResponse.json({ ...result, newlyUnlockedAchievements })
    }
    return NextResponse.json(result)
  } catch (error) {
    logger.error('Series import failed:', error)
    return NextResponse.json({ error: 'Import failed' }, { status: 500 })
  }
}

export const POST = withRateLimit(handler, rateLimitConfigs.write, async () => {
  const session = await getServerSession(authOptions)
  return session?.user?.id
})
