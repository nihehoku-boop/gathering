import { MetadataRoute } from 'next'
import { prisma } from '@/lib/prisma'
import { getAllCollectSlugs } from '@/lib/collect-pages'
import { codeToSlug } from '@/lib/inducks-shared'
import { siteUrl } from '@/lib/sitemap-base'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = siteUrl()

  // Only include URLs that are crawlable without login (no redirect to signin).
  // community, recommended, leaderboard require auth and redirect — listing them
  // caused Google to waste crawl budget and see only one real page.
  const staticUrls: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/help`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/cookies`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/impressum`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
  ]

  const collectUrls: MetadataRoute.Sitemap = getAllCollectSlugs().map((slug) => ({
    url: `${baseUrl}/collect/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'monthly' as const,
    priority: 0.8,
  }))

  let blogUrls: MetadataRoute.Sitemap = []
  try {
    const blogPosts = await prisma.blogPost.findMany({
      where: {
        published: true,
        publishedAt: { not: null },
      },
      select: {
        slug: true,
        updatedAt: true,
      },
    })
    blogUrls = blogPosts.map((post: { slug: string; updatedAt: Date }) => ({
      url: `${baseUrl}/blog/${post.slug}`,
      lastModified: post.updatedAt,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    }))
  } catch {
    // If DB unavailable at build/crawl time, still return static URLs
  }

  // Every German series has its own public page: the biggest part of what search engines can find
  let seriesUrls: MetadataRoute.Sitemap = []
  try {
    const series = await prisma.inducksPublication.findMany({
      where: { country: 'de', issueCount: { gt: 0 } },
      select: { code: true, popularity: true },
      orderBy: { popularity: 'desc' },
    })
    seriesUrls = [
      { url: `${baseUrl}/series`, changeFrequency: 'weekly', priority: 0.9 },
      { url: `${baseUrl}/releases`, changeFrequency: 'weekly', priority: 0.7 },
      { url: `${baseUrl}/characters`, changeFrequency: 'monthly', priority: 0.6 },
      { url: `${baseUrl}/people`, changeFrequency: 'monthly', priority: 0.6 },
      ...series.map((s: { code: string }, i: number) => ({
        url: `${baseUrl}/series/${codeToSlug(s.code)}`,
        changeFrequency: 'weekly' as const,
        priority: i < 50 ? 0.8 : 0.5,
      })),
    ]
  } catch {
    // Database not reachable at build time: the static part is still useful
  }

  // The blog index only counts once there is something on it
  const blogIndex: MetadataRoute.Sitemap = blogUrls.length ? [{ url: `${baseUrl}/blog`, changeFrequency: 'weekly', priority: 0.6 }] : []

  return [...staticUrls, ...collectUrls, ...seriesUrls, ...blogIndex, ...blogUrls]
}

