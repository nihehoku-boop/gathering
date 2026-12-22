import type { MetadataRoute } from 'next'
import { prisma } from '@/lib/prisma'
import { personHref } from '@/lib/inducks-shared'
import { siteUrl } from '@/lib/sitemap-base'

export const revalidate = 86400

/** Artists and writers with at least a handful of German stories (/people/sitemap.xml) */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl()
  const people = await prisma.inducksPerson
    .findMany({ where: { storyCount: { gte: 5 } }, select: { code: true, storyCount: true }, orderBy: { storyCount: 'desc' } })
    .catch(() => [] as { code: string; storyCount: number }[])
  return people.map((p: { code: string }, i: number) => ({
    url: `${base}${personHref(p.code)}`,
    changeFrequency: 'monthly' as const,
    priority: i < 100 ? 0.6 : 0.4,
  }))
}
