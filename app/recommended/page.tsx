import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import RecommendedCollectionsList from '@/components/RecommendedCollectionsList'
import AppShell from '@/components/AppShell'
import { PageHeader } from '@/components/ui/page-header'
import BackLink from '@/components/ui/BackLink'

export const metadata: Metadata = {
  title: 'Ready-made lists',
  description: 'Complete checklists for book series, comics, films, cards and more. Add one and start ticking off what you own.',
}

export default async function RecommendedPage() {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/auth/signin')

  return (
    <AppShell>
      <BackLink />
      <PageHeader
        eyebrow="Explore"
        title="Ready-made lists"
        description="Complete checklists for series, sets and editions, kept up to date. Add one and you only have to tick off what you own."
      />
      <RecommendedCollectionsList />
    </AppShell>
  )
}
