import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { prisma } from '@/lib/prisma'
import { reissueCode } from '@/lib/ltb-reissues'

/** How many cover variants each item of a collection has, for those with more than one: { itemId: count } */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const collection = await prisma.collection.findFirst({ where: { id, userId: session.user.id }, select: { recommendedCollectionId: true } })
  if (!collection) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const items = (await prisma.item.findMany({ where: { collectionId: id }, select: { id: true, number: true, customFields: true } })) as { id: string; number: number | null; customFields: string }[]
  const list = collection.recommendedCollectionId
    ? await prisma.recommendedCollection.findUnique({ where: { id: collection.recommendedCollectionId }, select: { inducksCode: true } })
    : null

  // Each item's Inducks series and number: written into lists made from Inducks, else the list's series and the volume number
  const refs = new Map<string, { pub: string; base: string }>()
  for (const item of items) {
    let ref: { pub: string; base: string } | null = null
    try {
      const m = (JSON.parse(item.customFields || '{}') as { inducks?: string }).inducks?.match(/^([a-z]+\/[A-Za-z0-9]+) (.+)$/)
      if (m) ref = { pub: m[1], base: m[2] }
    } catch {
      // not JSON
    }
    if (!ref && list?.inducksCode && item.number !== null) ref = { pub: list.inducksCode, base: String(item.number) }
    if (ref) refs.set(item.id, ref)
  }
  const pubs = [...new Set([...refs.values()].map((r) => r.pub))]
  if (!pubs.length) return NextResponse.json({})

  const groups = (await prisma.inducksIssue.groupBy({
    by: ['publicationCode', 'baseNumber'],
    where: { publicationCode: { in: pubs } },
    _count: { _all: true },
  })) as { publicationCode: string; baseNumber: string; _count: { _all: number } }[]
  const counts = new Map(groups.filter((g) => g._count._all > 1).map((g) => [`${g.publicationCode} ${g.baseNumber}`, g._count._all]))

  const out: Record<string, number> = {}
  for (const [itemId, ref] of refs) {
    // The LTB reissue of 1997 to 2008 is one more cover of the volume
    const n = (counts.get(`${ref.pub} ${ref.base}`) ?? 1) + (reissueCode(ref.pub, ref.base) ? 1 : 0)
    if (n > 1) out[itemId] = n
  }
  const res = NextResponse.json(out)
  res.headers.set('Cache-Control', 'private, max-age=600')
  return res
}
