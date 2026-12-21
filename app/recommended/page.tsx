import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import RecommendedCollectionsList from '@/components/RecommendedCollectionsList'
import AppShell from '@/components/AppShell'
import { PageHeader } from '@/components/ui/page-header'
import BackLink from '@/components/ui/BackLink'
import { getLocale } from '@/lib/i18n/server'
import { getMessages } from '@/lib/i18n/messages'

export async function generateMetadata(): Promise<Metadata> {
  const M = getMessages(await getLocale()).misc
  return { title: M.recTitle, description: M.recMeta }
}

export default async function RecommendedPage() {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/auth/signin')
  const M = getMessages(await getLocale()).misc

  return (
    <AppShell>
      <BackLink />
      <PageHeader
        eyebrow={M.exploreEyebrow}
        title={M.recTitle}
        description={M.recDesc}
      />
      <RecommendedCollectionsList />
    </AppShell>
  )
}
