import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { ensureSeriesList, slugToCode } from '@/lib/inducks'
import { revalidateTag } from 'next/cache'
import { SERIES_LIST_TAG, seriesTag } from '@/lib/series-data'

/**
 * Makes sure there is a ready-made list for the series and returns its id,
 * so the client can add it to the account like any ready-made list.
 */
export async function POST(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const code = slugToCode((await params).slug)
  const list = await ensureSeriesList(code)
  if (!list) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  // The series page has to know its list right away, or it would keep offering "Add"
  revalidateTag(seriesTag(code), { expire: 0 })
  revalidateTag(SERIES_LIST_TAG, 'max')
  return NextResponse.json({ listId: list.id })
}
