import { NextRequest, NextResponse } from 'next/server'
import { cachedSearchStories, type Scope } from '@/lib/inducks-profile'

/** Filtered stories of one person or character: ?person=CB or ?character=US, plus role, decade, series, q, sort, page */
export async function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams
  const person = p.get('person')
  const character = p.get('character')
  if (!person === !character) return NextResponse.json({ error: 'person or character' }, { status: 400 })
  const scope: Scope = person ? { person: person.slice(0, 40) } : { character: character!.slice(0, 60) }
  const role = p.get('role')
  const sort = p.get('sort')
  const result = await cachedSearchStories({
    scope,
    role: role && ['w', 'p', 'a', 'i'].includes(role) ? role : null,
    decade: p.get('decade'),
    series: p.get('series')?.slice(0, 40) || null,
    q: p.get('q')?.trim().slice(0, 60) || null,
    sort: sort === 'oldest' || sort === 'newest' ? sort : 'printed',
    page: Math.min(200, Math.max(0, Number(p.get('page')) || 0)),
  })
  const res = NextResponse.json(result)
  res.headers.set('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400')
  return res
}
