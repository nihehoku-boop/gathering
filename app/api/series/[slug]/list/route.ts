import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { ensureSeriesList, slugToCode } from '@/lib/inducks'
import { serverCache } from '@/lib/server-cache'

/**
 * Makes sure there is a ready-made list for the series and returns its id,
 * so the client can add it to the account like any ready-made list.
 */
export async function POST(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const list = await ensureSeriesList(slugToCode((await params).slug))
  if (!list) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  serverCache.deletePattern('series:')
  return NextResponse.json({ listId: list.id })
}
