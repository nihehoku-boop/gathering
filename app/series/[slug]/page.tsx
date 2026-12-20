import type { Metadata } from 'next'
import AppShell from '@/components/AppShell'
import SeriesDetail from '@/components/series/SeriesDetail'
import { prisma } from '@/lib/prisma'
import { slugToCode } from '@/lib/inducks-shared'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const pub = await prisma.inducksPublication
    .findUnique({ where: { code: slugToCode((await params).slug) }, select: { title: true, issueCount: true } })
    .catch(() => null)
  if (!pub) return { title: 'Series' }
  return { title: pub.title, description: `${pub.title}: ${pub.issueCount} issues with titles and release dates. Add the series to your collection on Colletro.` }
}

export default async function SeriesDetailPage({ params }: Props) {
  const { slug } = await params
  return (
    <AppShell>
      <SeriesDetail slug={slug} />
    </AppShell>
  )
}
