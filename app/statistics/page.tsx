import type { Metadata } from 'next'
import { getServerSession } from 'next-auth'
import AppShell from '@/components/AppShell'
import { PageHeader } from '@/components/ui/page-header'
import BackLink from '@/components/ui/BackLink'
import { authOptions } from '@/lib/auth-config'
import { getLocale } from '@/lib/i18n/server'
import { getMessages } from '@/lib/i18n/messages'
import { collectorProfile } from '@/lib/collector-stats'
import StatisticsView from '@/components/statistics/StatisticsView'

export async function generateMetadata(): Promise<Metadata> {
  const S = getMessages(await getLocale()).stats
  return { title: S.title, description: S.lead }
}

export default async function StatisticsPage() {
  const locale = await getLocale()
  const S = getMessages(locale).stats
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return (
      <AppShell>
        <PageHeader eyebrow={S.eyebrow} title={S.title} description={S.signIn} />
      </AppShell>
    )
  }

  const p = await collectorProfile(session.user.id)
  return (
    <AppShell>
      <BackLink />
      <PageHeader eyebrow={S.eyebrow} title={S.title} description={S.lead} />
      <StatisticsView p={p} locale={locale} />
    </AppShell>
  )
}
