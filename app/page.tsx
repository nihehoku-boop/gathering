import { getServerSession } from 'next-auth'
import { authOptions } from "@/lib/auth-config"
import CollectionsList from '@/components/CollectionsList'
import AppShell from '@/components/AppShell'
import LandingPage from '@/components/LandingPage'
import LandingFAQSchema from '@/components/LandingFAQSchema'
import OnboardingTour from '@/components/OnboardingTour'
import { getBadgeEmoji } from '@/lib/badges'
import { landingData } from '@/lib/landing-data'
import { getLocale } from '@/lib/i18n/server'
import { getMessages } from '@/lib/i18n/messages'

export default async function Home() {
  const session = await getServerSession(authOptions)

  // Show landing page if not logged in, otherwise show collections
  if (!session) {
    return (
      <>
        <LandingFAQSchema />
        <LandingPage data={await landingData()} />
      </>
    )
  }

  const L = getMessages(await getLocale()).colList

  return (
    <>
      <AppShell>
        <p className="mb-2 flex flex-wrap items-center gap-1.5 text-sm text-[var(--text-secondary)]">
          <span>{L.welcome}</span>
          {session.user?.badge && <span className="flex-shrink-0">{getBadgeEmoji(session.user.badge) || session.user.badge}</span>}
          <span className="break-words font-medium text-[var(--text-primary)]">{session.user?.name || L.collectorFallback}</span>
        </p>
        <CollectionsList />
      </AppShell>
      <OnboardingTour />
    </>
  )
}
