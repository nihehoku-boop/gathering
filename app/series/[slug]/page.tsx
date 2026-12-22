import type { Metadata } from 'next'
import AppShell from '@/components/AppShell'
import SeriesDetail from '@/components/series/SeriesDetail'
import { prisma } from '@/lib/prisma'
import { slugToCode, codeToSlug } from '@/lib/inducks-shared'
import { getLocale } from '@/lib/i18n/server'
import { seriesDescription } from '@/lib/series-descriptions'
import { notFound } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { getSeriesDetail } from '@/lib/series-data'
import JsonLd, { breadcrumbs } from '@/components/JsonLd'
import { siteUrl } from '@/lib/sitemap-base'
import { getMessages } from '@/lib/i18n/messages'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const pub = await prisma.inducksPublication
    .findUnique({ where: { code: slugToCode((await params).slug) }, select: { title: true, issueCount: true } })
    .catch(() => null)
  const locale = await getLocale()
  const de = locale === 'de'
  if (!pub) return { title: de ? 'Reihe' : 'Series' }
  const code = slugToCode((await params).slug)
  const intro = seriesDescription({ inducksCode: code, name: pub.title }, locale)
  const fallback = de
    ? `${pub.title}: alle ${pub.issueCount} Ausgaben mit Titel, Cover und Erscheinungsdatum. Hak ab, was du hast, und sieh, was dir fehlt.`
    : `${pub.title}: all ${pub.issueCount} issues with titles, covers and release dates. Tick off what you own and see what is missing.`
  const description = intro ? `${intro.slice(0, 120).replace(/\s+\S*$/, '')} … ${de ? `${pub.issueCount} Ausgaben zum Abhaken.` : `${pub.issueCount} issues to tick off.`}` : fallback
  return {
    title: pub.title,
    description,
    alternates: { canonical: `/series/${codeToSlug(code)}` },
    openGraph: { title: pub.title, description },
  }
}

export default async function SeriesDetailPage({ params }: Props) {
  const { slug } = await params
  const session = await getServerSession(authOptions)
  const data = await getSeriesDetail(slugToCode(slug), session?.user?.id).catch(() => undefined)
  if (data === null) notFound()
  const locale = await getLocale()
  const base = siteUrl()
  const path = `/series/${codeToSlug(slugToCode(slug))}`
  const ld = data
    ? [
        {
          '@context': 'https://schema.org',
          '@type': 'ComicSeries',
          name: data.title,
          url: `${base}${path}`,
          inLanguage: 'de',
          ...(data.publisher ? { publisher: { '@type': 'Organization', name: data.publisher } } : {}),
          ...(data.firstDate ? { startDate: data.firstDate.slice(0, 10) } : {}),
          ...(!data.active && data.lastDate ? { endDate: data.lastDate.slice(0, 10) } : {}),
          ...(data.coverImage ? { image: data.coverImage } : {}),
          description: seriesDescription({ inducksCode: data.code, name: data.title }, locale) ?? undefined,
        },
        breadcrumbs(base, [['Colletro', '/'], [getMessages(locale).series.nav, '/series'], [data.title, path]]),
      ]
    : []
  return (
    <AppShell>
      <JsonLd data={ld} />
      <SeriesDetail slug={slug} initial={data} intro={data ? seriesDescription({ inducksCode: data.code, name: data.title }, await getLocale()) : null} />
    </AppShell>
  )
}
