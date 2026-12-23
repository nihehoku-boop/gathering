import { prisma } from '@/lib/prisma'
import { issueContents, issueForItem } from '@/lib/inducks-queries'
import { codeToSlug } from '@/lib/inducks-shared'
import { variantCover } from '@/lib/variant-covers'
import { isReissueCode, reissueCode } from '@/lib/ltb-reissues'
import { reissueCover } from '@/lib/reissue-covers'

export type StoriesItem = {
  number: number | null
  customFields: string
  sourceItemId: string | null
  /** The item's own cover, used when the ready-made list has none */
  image?: string | null
  collection: { recommendedCollectionId: string | null }
}

function ownedVariantOf(customFields: string): string | null {
  try {
    const v = (JSON.parse(customFields || '{}') as { coverVariant?: unknown }).coverVariant
    return typeof v === 'string' ? v : null
  } catch {
    return null
  }
}

async function listCover(item: StoriesItem): Promise<string | null> {
  if (item.sourceItemId) {
    const source = (await prisma.recommendedItem.findUnique({ where: { id: item.sourceItemId }, select: { image: true } })) as { image: string | null } | null
    if (source?.image) return source.image
  }
  return item.image ?? null
}

/**
 * The stories inside the comic an item stands for. The issue is found from
 * the item's Inducks reference, or from the ready-made list it came from and
 * its number.
 */
export async function storiesForItem(item: StoriesItem) {
  const target = await issueForItem(item)
  if (!target) return { issue: null, contents: [] }
  const issues = (await prisma.inducksIssue.findMany({
    where: { publicationCode: target.publicationCode, baseNumber: target.base },
    select: { code: true, variant: true, comment: true, printRun: true },
    orderBy: { position: 'asc' },
  })) as { code: string; variant: string | null; comment: string | null; printRun: string | null }[]
  const contents = issues.length ? await issueContents(issues.map((i) => i.code)) : []
  const variants = issues.map((i) => ({ code: i.code, variant: i.variant, image: variantCover(i.code), comment: i.comment && i.comment.length <= 140 ? i.comment : null, reissue: false }))
  // The LTB reissue of 1997 to 2008 counts as one more cover of the original volume
  const reissue = issues.length ? reissueCode(target.publicationCode, target.base) : null
  if (reissue) {
    // Next to the reissue the regular edition needs its picture too, or the
    // pick shows an empty box for the cover the tile shows. The list's cover
    // is the original here, unless originalCover already gave a better one.
    const regular = variants.find((v) => !v.image && (v.variant === null || v.variant === 'A'))
    if (regular) regular.image = (await listCover(item)) ?? null
  }
  if (reissue) variants.push({ code: reissue, variant: null, image: await reissueCover(target.base), comment: null, reissue: true })
  return {
    issue: { series: codeToSlug(target.publicationCode), number: target.base },
    contents,
    // Cover variants of this number, and which one the owner said they have
    variants: variants.length > 1 ? variants : [],
    ownedVariant: ownedVariantOf(item.customFields),
  }
}

/** The title of a picked cover, kept only where original and reissue differ in title */
export async function variantTitle(code: string): Promise<string | null> {
  const issue = (await prisma.inducksIssue.findUnique({ where: { code }, select: { publicationCode: true, baseNumber: true, title: true } })) as
    | { publicationCode: string; baseNumber: string | null; title: string | null }
    | null
  if (!issue?.title) return null
  const withReissue = isReissueCode(code) || reissueCode(issue.publicationCode, (issue.baseNumber ?? '').trim()) !== null
  return withReissue ? issue.title : null
}
