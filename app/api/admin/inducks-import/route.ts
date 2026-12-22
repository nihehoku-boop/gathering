import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { isUserAdmin } from '@/lib/user-cache'
import { importInducks } from '@/lib/inducks'
import { revalidateTag } from 'next/cache'
import { CATALOG_TAG } from '@/lib/series-data'
import { logger } from '@/lib/logger'

export const maxDuration = 300

/** Admin trigger for the Inducks import */
export async function POST() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!(await isUserAdmin(session.user.id))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const lines: string[] = []
  try {
    const report = await importInducks({ log: (line) => lines.push(line) })
    revalidateTag(CATALOG_TAG, 'max')
    return NextResponse.json({ ...report, log: lines })
  } catch (error) {
    logger.error('[Inducks import] failed', error)
    return NextResponse.json({ error: 'Import failed', log: lines }, { status: 500 })
  }
}
