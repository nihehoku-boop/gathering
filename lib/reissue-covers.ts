import { prisma } from '@/lib/prisma'
import { REISSUE_PUB } from '@/lib/ltb-reissues'

/** Covers of the LTB reissues, by number, from the ready-made list of the reissue series */
export async function reissueCovers(): Promise<Map<string, string>> {
  const list = await prisma.recommendedCollection.findFirst({ where: { inducksCode: REISSUE_PUB }, orderBy: { createdAt: 'asc' }, select: { id: true } })
  if (!list) return new Map()
  const prefix = `inducks:${REISSUE_PUB}#`
  const items = (await prisma.recommendedItem.findMany({
    where: { recommendedCollectionId: list.id, sourceUrl: { startsWith: prefix }, image: { not: null } },
    select: { sourceUrl: true, image: true },
  })) as { sourceUrl: string; image: string }[]
  return new Map(items.map((i) => [i.sourceUrl.slice(prefix.length), i.image]))
}

/** The cover of one reissue */
export async function reissueCover(base: string): Promise<string | null> {
  const list = await prisma.recommendedCollection.findFirst({ where: { inducksCode: REISSUE_PUB }, orderBy: { createdAt: 'asc' }, select: { id: true } })
  if (!list) return null
  const item = await prisma.recommendedItem.findFirst({ where: { recommendedCollectionId: list.id, sourceUrl: `inducks:${REISSUE_PUB}#${base}` }, select: { image: true } })
  return item?.image ?? null
}
