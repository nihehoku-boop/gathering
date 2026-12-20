import { NextRequest, NextResponse } from 'next/server'
import { issueContents } from '@/lib/inducks-queries'

/** Contents of an issue: ?code=de/LTB 598A&code=de/LTB 598B (all variants of one number) */
export async function GET(request: NextRequest) {
  const codes = request.nextUrl.searchParams.getAll('code').filter((c) => c.length < 40).slice(0, 30)
  if (!codes.length) return NextResponse.json({ error: 'code missing' }, { status: 400 })
  const res = NextResponse.json(await issueContents(codes))
  res.headers.set('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400')
  return res
}
