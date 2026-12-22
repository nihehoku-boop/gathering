import type { MetadataRoute } from 'next'
import { prisma } from '@/lib/prisma'
import { characterHref } from '@/lib/inducks-shared'
import { siteUrl } from '@/lib/sitemap-base'

export const revalidate = 86400

/** Characters with at least a handful of German stories (/characters/sitemap.xml) */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl()
  const characters = await prisma.inducksCharacter
    .findMany({ where: { storyCount: { gte: 5 } }, select: { code: true }, orderBy: { storyCount: 'desc' } })
    .catch(() => [] as { code: string }[])
  return characters.map((c: { code: string }, i: number) => ({
    url: `${base}${characterHref(c.code)}`,
    changeFrequency: 'monthly' as const,
    priority: i < 100 ? 0.6 : 0.4,
  }))
}
