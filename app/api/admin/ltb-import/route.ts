import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { isUserAdmin } from '@/lib/user-cache'
import { importAllLtbLists } from '@/lib/ltb-import'
import { logger } from '@/lib/logger'

export const maxDuration = 300

/**
 * Admin trigger for the LTB import. Each call adds at most `limit` volumes so
 * it fits in one request; the dashboard calls it again while there is more.
 */
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!(await isUserAdmin(session.user.id))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await request.json().catch(() => ({}))
  const full = body?.full === true
  const lines: string[] = []
  try {
    const reports = await importAllLtbLists({ full, limit: 40, log: (line) => lines.push(line) })
    const added = reports.reduce((sum, r) => sum + r.added, 0)
    return NextResponse.json({ added, more: added >= 40, created: reports.filter((r) => r.created).map((r) => r.name), log: lines })
  } catch (error) {
    logger.error('[LTB import] failed', error)
    return NextResponse.json({ error: 'Import failed', log: lines }, { status: 500 })
  }
}
