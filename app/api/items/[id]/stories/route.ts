import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { prisma } from '@/lib/prisma'
import { issueContents, issueForItem } from '@/lib/inducks-queries'
import { codeToSlug } from '@/lib/inducks-shared'
import { variantCover } from '@/lib/variant-covers'
import { reissueCode } from '@/lib/ltb-reissues'
import { reissueCover } from '@/lib/reissue-covers'

/**
 * The stories inside the comic an item stands for. The issue is found from
 * the item's Inducks reference, or from the ready-made list it came from and
 * its number.
 */
function ownedVariantOf(customFields: string): string | null {
  try {
    const v = (JSON.parse(customFields || '{}') as { coverVariant?: unknown }).coverVariant
    return typeof v === 'string' ? v : null
  } catch {
    return null
  }
}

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
    select: { code: true, variant: true, comment: true, printRun: true },
    orderBy: { position: 'asc' },
  })) as { code: string; variant: string | null; comment: string | null; printRun: string | null }[]
  const contents = issues.length ? await issueContents(issues.map((i) => i.code)) : []
  const variants = issues.map((i) => ({ code: i.code, variant: i.variant, image: variantCover(i.code), comment: i.comment && i.comment.length <= 140 ? i.comment : null, reissue: false }))
  // The LTB reissue of 1997 to 2008 counts as one more cover of the original volume
  const reissue = issues.length ? reissueCode(target.publicationCode, target.base) : null
  if (reissue) variants.push({ code: reissue, variant: null, image: await reissueCover(target.base), comment: null, reissue: true })
  return NextResponse.json({
    issue: { series: codeToSlug(target.publicationCode), number: target.base },
    contents,
    // Cover variants of this number, and which one the user said they own
    variants: variants.length > 1 ? variants : [],
    ownedVariant: ownedVariantOf(item.customFields),
  })
}
