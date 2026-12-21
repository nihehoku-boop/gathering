import type { Metadata } from 'next'
import AppShell from '@/components/AppShell'
import SeriesDetail from '@/components/series/SeriesDetail'
import { prisma } from '@/lib/prisma'
import { slugToCode, codeToSlug } from '@/lib/inducks-shared'
import { getLocale } from '@/lib/i18n/server'
import { seriesDescription } from '@/lib/series-descriptions'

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
  return (
    <AppShell>
      <SeriesDetail slug={slug} />
    </AppShell>
  )
}
