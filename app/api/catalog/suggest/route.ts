import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { characterName } from '@/lib/inducks-shared'

const LIMIT = 8

/** Catalogue suggestions for profile favourites: ?kind=character|person|story&q=dago */
export async function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams
  const kind = p.get('kind')
  const q = (p.get('q') || '').trim().slice(0, 60)
  const locale = p.get('locale') === 'en' ? 'en' : 'de'
  if (!['character', 'person', 'story'].includes(kind || '')) return NextResponse.json({ error: 'kind' }, { status: 400 })
  if (q.length < 2) return NextResponse.json({ results: [] })

  try {
    let results: { code: string; label: string; detail?: string | null }[] = []
    if (kind === 'character') {
      const rows = await prisma.inducksCharacter.findMany({
        where: { OR: [{ name: { contains: q, mode: 'insensitive' } }, { nameDe: { contains: q, mode: 'insensitive' } }] },
        orderBy: { storyCount: 'desc' },
        take: LIMIT,
        select: { code: true, name: true, nameDe: true },
      })
      results = rows.map((c: { code: string; name: string; nameDe: string | null }) => ({ code: c.code, label: characterName(c, locale) }))
    } else if (kind === 'person') {
      const rows = await prisma.inducksPerson.findMany({
        where: { name: { contains: q, mode: 'insensitive' } },
        orderBy: { storyCount: 'desc' },
        take: LIMIT,
        select: { code: true, name: true, country: true },
      })
      results = rows.map((r: { code: string; name: string; country: string | null }) => ({ code: r.code, label: r.name, detail: r.country }))
    } else {
      const rows = await prisma.inducksStory.findMany({
        where: { kind: 'n', title: { contains: q, mode: 'insensitive' } },
        orderBy: { germanCount: 'desc' },
        take: LIMIT,
        select: { code: true, title: true, firstDate: true },
      })
      results = rows.map((s: { code: string; title: string | null; firstDate: string | null }) => ({ code: s.code, label: s.title || s.code, detail: s.firstDate?.slice(0, 4) || null }))
    }
    const res = NextResponse.json({ results })
    res.headers.set('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800')
    return res
  } catch (error) {
    logger.error('Catalogue suggestions failed:', error)
    return NextResponse.json({ results: [] }, { status: 500 })
  }
}
