import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { prisma } from '@/lib/prisma'
import { slugToCode, groupVariants } from '@/lib/inducks'

export const dynamic = 'force-dynamic'

/** One series with all its issues, and whether the visitor already collects it */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const code = slugToCode((await params).slug)
  const pub = await prisma.inducksPublication.findUnique({ where: { code }, include: { issues: { orderBy: { position: 'asc' } } } })
  if (!pub) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const list = await prisma.recommendedCollection.findFirst({
    where: { inducksCode: code },
    orderBy: { createdAt: 'asc' },
    select: { id: true, coverImage: true, items: { select: { sourceUrl: true, number: true, image: true } } },
  })
  // Covers from our LTB lists, matched by number
  const coverByNumber = new Map<number, string>()
  for (const item of list?.items ?? []) if (item.number !== null && item.image) coverByNumber.set(item.number, item.image)

  const session = await getServerSession(authOptions)
  const mine = session?.user?.id && list
    ? await prisma.collection.findFirst({ where: { userId: session.user.id, recommendedCollectionId: list.id }, select: { id: true } })
    : null

  return NextResponse.json({
    code: pub.code,
    title: pub.title,
    kind: pub.kind,
    category: pub.category,
    publisher: pub.publisher,
    issueCount: pub.issueCount,
    firstDate: pub.firstDate,
    lastDate: pub.lastDate,
    active: pub.active,
    listId: list?.id ?? null,
    coverImage: list?.coverImage ?? null,
    myCollectionId: mine?.id ?? null,
    issues: groupVariants(pub.issues as Parameters<typeof groupVariants>[0]).map((g) => ({
      base: g.base,
      cover: /^\d+$/.test(g.base) ? coverByNumber.get(Number(g.base)) ?? null : null,
      variants: g.issues.map((i) => {
        const full = i as typeof i & { comment: string | null; printRun: string | null }
        return {
          code: i.code,
          number: i.number,
          variant: i.variant,
          title: i.title,
          date: i.date,
          pages: i.pages,
          price: i.price,
          comment: full.comment,
          printRun: full.printRun,
        }
      }),
    })),
  })
}
