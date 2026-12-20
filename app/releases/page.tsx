import type { Metadata } from 'next'
import AppShell from '@/components/AppShell'
import { PageHeader } from '@/components/ui/page-header'
import ReleaseCard, { type Release } from '@/components/series/ReleaseCard'
import InducksCredit from '@/components/series/InducksCredit'
import { prisma } from '@/lib/prisma'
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

  return (
    <AppShell>
      <PageHeader eyebrow={R.eyebrow} title={R.title} description={R.description} />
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
