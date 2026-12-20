import type { Metadata } from 'next'
import { getServerSession } from 'next-auth'
import AppShell from '@/components/AppShell'
import { PageHeader } from '@/components/ui/page-header'
import BackLink from '@/components/ui/BackLink'
import AchievementsBoard from '@/components/achievements/AchievementsBoard'
import { authOptions } from '@/lib/auth-config'
import { getLocale } from '@/lib/i18n/server'
import { getMessages } from '@/lib/i18n/messages'

export async function generateMetadata(): Promise<Metadata> {
  const A = getMessages(await getLocale()).achievementsPage
  return { title: A.title, description: A.lead }
}

export default async function AchievementsPage() {
  const A = getMessages(await getLocale()).achievementsPage
  const session = await getServerSession(authOptions)
  return (
    <AppShell>
      <BackLink />
      <PageHeader eyebrow={A.eyebrow} title={A.title} description={session?.user?.id ? A.lead : A.signIn} />
      {session?.user?.id && <AchievementsBoard />}
    </AppShell>
  )
}
