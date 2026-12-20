import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { prisma } from '@/lib/prisma'
import { issueContents, issueForItem } from '@/lib/inducks-queries'
import { codeToSlug } from '@/lib/inducks-shared'

/**
 * The stories inside the comic an item stands for. The issue is found from
 * the item's Inducks reference, or from the ready-made list it came from and
 * its number.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params

  const item = await prisma.item.findUnique({
    where: { id },
    select: {
      number: true,
      customFields: true,
      sourceItemId: true,
      collection: { select: { userId: true, recommendedCollectionId: true } },
    },
  })
  if (!item || item.collection.userId !== session.user.id) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const target = await issueForItem(item)
  if (!target) return NextResponse.json({ issue: null, contents: [] })
  const issues = (await prisma.inducksIssue.findMany({
    where: { publicationCode: target.publicationCode, baseNumber: target.base },
    select: { code: true },
  })) as { code: string }[]
  const contents = issues.length ? await issueContents(issues.map((i) => i.code)) : []
  return NextResponse.json({ issue: { series: codeToSlug(target.publicationCode), number: target.base }, contents })
}
