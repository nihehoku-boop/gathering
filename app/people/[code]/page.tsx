import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import AppShell from '@/components/AppShell'
import StoryList from '@/components/series/StoryList'
import InducksCredit from '@/components/series/InducksCredit'
import { prisma } from '@/lib/prisma'
import { countryName, storiesWithCredits } from '@/lib/inducks-queries'
import { ROLE_ORDER } from '@/lib/inducks-shared'
import { getLocale } from '@/lib/i18n/server'
import { getMessages } from '@/lib/i18n/messages'

type Props = { params: Promise<{ code: string }> }
const LIMIT = 200

const load = async (raw: string) => prisma.inducksPerson.findUnique({ where: { code: decodeURIComponent(raw) } })

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const person = await load((await params).code).catch(() => null)
  if (!person) return { title: 'Artist' }
  return { title: person.name, description: `${person.name}: ${person.storyCount} stories in German Disney comics.` }
}

export default async function PersonPage({ params }: Props) {
  const person = await load((await params).code)
  if (!person) notFound()
  const locale = await getLocale()
  const messages = getMessages(locale)
  const T = messages.stories

  const credits = (await prisma.inducksCredit.findMany({ where: { personCode: person.code }, select: { storyCode: true, role: true } })) as { storyCode: string; role: string }[]
  const roleCount = ROLE_ORDER.map((role) => ({ role, n: credits.filter((c) => c.role === role).length })).filter((r) => r.n)
  const stories = await storiesWithCredits([...new Set(credits.map((c) => c.storyCode))], LIMIT)

  return (
    <AppShell>
      <Link href="/people" className="mb-4 inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
        <ArrowLeft className="h-4 w-4" />
        {T.peopleTitle}
      </Link>
      <header className="mb-8">
        {person.country && <div className="mb-2 text-sm text-[var(--text-secondary)]">{countryName(person.country, locale)}</div>}
        <h1 className="break-words text-[32px] font-extrabold leading-[1.04] tracking-[-0.03em] text-[var(--text-primary)] sm:text-[44px]">{person.name}</h1>
        <p className="mt-2 text-[var(--text-secondary)]">
          {[T.storyCount.replace('{n}', person.storyCount.toLocaleString(locale)), ...roleCount.map((r) => `${T.roles[r.role]} ${r.n.toLocaleString(locale)}`)].join(', ')}
        </p>
      </header>
      <h2 className="mb-3 text-lg font-bold text-[var(--text-primary)]">{T.topStories}</h2>
      <StoryList stories={stories} messages={messages} />
      <InducksCredit className="mt-8" />
    </AppShell>
  )
}
