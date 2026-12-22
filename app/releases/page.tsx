import type { Metadata } from 'next'
import AppShell from '@/components/AppShell'
import { PageHeader } from '@/components/ui/page-header'
import ReleaseCard, { type Release } from '@/components/series/ReleaseCard'
import InducksCredit from '@/components/series/InducksCredit'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { UPDATES_CATEGORY } from '@/lib/blog-categories'
import { getLocale } from '@/lib/i18n/server'
import { getMessages } from '@/lib/i18n/messages'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const R = getMessages(await getLocale()).releases
  return { title: R.title, description: R.description }
}

export default async function ReleasesPage() {
  const locale = await getLocale()
  const messages = getMessages(locale)
  const R = messages.releases
  const releases = (await prisma.inducksRelease.findMany({ orderBy: { createdAt: 'desc' }, take: 30 })) as Release[]
  // Colletro's own news are posts in the Updates category; they live here, not among the blog's opinion pieces
  const news = (await prisma.blogPost.findMany({
    where: { published: true, publishedAt: { not: null }, category: UPDATES_CATEGORY },
    orderBy: { publishedAt: 'desc' },
    take: 10,
    select: { slug: true, title: true, excerpt: true, publishedAt: true },
  })) as { slug: string; title: string; excerpt: string | null; publishedAt: Date }[]
  const dateOf = (d: Date) => d.toLocaleDateString(locale === 'de' ? 'de-DE' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <AppShell>
      <PageHeader eyebrow={R.eyebrow} title={R.title} description={R.description} />
      {news.length > 0 && (
        <section aria-labelledby="site-news" className="mb-12">
          <h2 id="site-news" className="mb-4 text-2xl font-bold tracking-[-0.02em] text-[var(--text-primary)]">{R.siteTitle}</h2>
          <ol className="space-y-3">
            {news.map((post) => (
              <li key={post.slug}>
                <Link href={`/blog/${post.slug}`} className="block rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-5 transition-colors hover:border-[var(--border-hover)]">
                  <time dateTime={post.publishedAt.toISOString()} className="text-xs text-[var(--text-muted)]">{dateOf(post.publishedAt)}</time>
                  <span className="mt-1 block text-lg font-semibold leading-snug text-[var(--text-primary)]">{post.title}</span>
                  {post.excerpt && <span className="mt-1.5 block text-sm text-[var(--text-secondary)]">{post.excerpt}</span>}
                  <span className="mt-2 block text-sm font-semibold text-[var(--text-primary)]">{R.readMore} →</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}
      <h2 className="mb-1 text-2xl font-bold tracking-[-0.02em] text-[var(--text-primary)]">{R.catalogueTitle}</h2>
      <p className="mb-5 text-sm text-[var(--text-secondary)]">{R.catalogueLead}</p>
      {releases.length === 0 && <p className="text-[var(--text-secondary)]">{R.empty}</p>}
      <ol className="space-y-6">
        {releases.map((release) => (
          <ReleaseCard key={release.id} release={release} messages={messages} locale={locale} />
        ))}
      </ol>
      <p className="mt-6 text-sm text-[var(--text-muted)]">{R.nextUpdate}</p>
      <InducksCredit className="mt-2" />
    </AppShell>
  )
}
