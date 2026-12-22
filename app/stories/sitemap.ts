import type { MetadataRoute } from 'next'
import { prisma } from '@/lib/prisma'
import { storyHref } from '@/lib/inducks-shared'
import { siteUrl } from '@/lib/sitemap-base'

export const revalidate = 86400

/**
 * Stories printed more than once in German, with a German title (/stories/sitemap.xml).
 * About 17,000 pages, well under the 50,000 a sitemap may hold.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl()
  const stories = await prisma.inducksStory
    .findMany({ where: { germanCount: { gte: 2 }, title: { not: null } }, select: { code: true }, orderBy: { germanCount: 'desc' }, take: 45000 })
    .catch(() => [] as { code: string }[])
  return stories.map((s: { code: string }) => ({
    url: `${base}${storyHref(s.code)}`,
    changeFrequency: 'monthly' as const,
    priority: 0.4,
  }))
}
