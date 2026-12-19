import { getServerSession } from 'next-auth'
import { authOptions } from "@/lib/auth-config"
import CollectionsList from '@/components/CollectionsList'
import Navbar from '@/components/Navbar'
import Sidebar from '@/components/Sidebar'
import LandingPage from '@/components/LandingPage'
import LandingFAQSchema from '@/components/LandingFAQSchema'
import OnboardingTour from '@/components/OnboardingTour'
import { getBadgeEmoji } from '@/lib/badges'

export default async function Home() {
  const session = await getServerSession(authOptions)

  // Show landing page if not logged in, otherwise show collections
  if (!session) {
    return (
      <>
        <LandingFAQSchema />
        <LandingPage />
      </>
    )
  }

  return (
    <>
      <Sidebar />
      <Navbar />
      <main className="min-h-screen bg-[var(--bg-primary)] lg:ml-64">
        <div className="mx-auto max-w-[1600px] px-4 pb-16 pt-7 sm:px-8 lg:px-10">
          <p className="mb-2 flex flex-wrap items-center gap-1.5 text-sm text-[var(--text-secondary)]">
            <span>Welcome back,</span>
            {session.user?.badge && <span className="flex-shrink-0">{getBadgeEmoji(session.user.badge) || session.user.badge}</span>}
            <span className="break-words font-medium text-[var(--text-primary)]">{session.user?.name || 'collector'}</span>
          </p>
          <CollectionsList />
        </div>
      </main>
      <OnboardingTour />
    </>
  )
}

