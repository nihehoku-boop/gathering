import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { slugToCode } from '@/lib/inducks'
import { getSeriesDetail } from '@/lib/series-data'

export const dynamic = 'force-dynamic'

/** One series with all its issues, and whether the visitor already collects it */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const session = await getServerSession(authOptions)
  const data = await getSeriesDetail(slugToCode((await params).slug), session?.user?.id)
  if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(data)
}
