import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import AppShell from '@/components/AppShell'
import StoryList from '@/components/series/StoryList'
import StoryExplorer from '@/components/series/StoryExplorer'
import ProfileChips from '@/components/series/ProfileChips'
import InducksCredit from '@/components/series/InducksCredit'
import { prisma } from '@/lib/prisma'
import { countryName } from '@/lib/inducks-queries'
import { charactersWith, partnersOf, profile } from '@/lib/inducks-profile'
import { ROLE_ORDER, characterHref, characterName, codeToSlug, personHref } from '@/lib/inducks-shared'
import { getLocale } from '@/lib/i18n/server'
import { getMessages } from '@/lib/i18n/messages'

type Props = { params: Promise<{ code: string }> }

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
  const P = T.profile

  const roleRows = await prisma.inducksCredit.groupBy({ by: ['role'], where: { personCode: person.code }, _count: { _all: true } })
  const [data, partners, characters] = await Promise.all([profile({ person: person.code }), partnersOf(person.code), charactersWith({ person: person.code })])
  const roles = ROLE_ORDER.map((role) => ({
    code: role,
    n: (roleRows as { role: string; _count: { _all: number } }[]).find((r) => r.role === role)?._count._all ?? 0,
  })).filter((r) => r.n)
  const { from, to } = data.years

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
          {[
            T.storyCount.replace('{n}', person.storyCount.toLocaleString(locale)),
            from ? (from === to ? P.activeOne.replace('{year}', from) : P.active.replace('{from}', from).replace('{to}', to ?? from)) : null,
          ]
            .filter(Boolean)
            .join(', ')}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {roles.map((r) => (
            <span key={r.code} className="rounded-full bg-[var(--bg-secondary)] px-3 py-1 text-sm text-[var(--text-primary)]">
              {T.roles[r.code]} <span className="tabular-nums text-[var(--text-muted)]">{r.n.toLocaleString(locale)}</span>
            </span>
          ))}
        </div>
      </header>

      <div className="mb-10 grid grid-cols-1 gap-3 md:grid-cols-3">
        <ProfileChips
          title={P.inSeries}
          locale={locale}
          items={data.series.slice(0, 6).map((s) => ({ key: s.code, href: `/series/${codeToSlug(s.code)}`, label: s.title, n: s.n }))}
        />
        <ProfileChips title={P.partners} locale={locale} items={partners.slice(0, 6).map((p) => ({ key: p.code, href: personHref(p.code), label: p.name, n: p.n }))} />
        <ProfileChips
          title={P.drawnCharacters}
          locale={locale}
          items={characters.slice(0, 6).map((c) => ({ key: c.code, href: characterHref(c.code), label: characterName(c, locale), n: c.n }))}
        />
      </div>

      {data.top.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-3 text-lg font-bold text-[var(--text-primary)]">{P.mostPrinted}</h2>
          <StoryList stories={data.top} messages={messages} />
        </section>
      )}

      <StoryExplorer scope={{ person: person.code }} decades={data.decades} series={data.series} roles={roles} />
      <InducksCredit className="mt-8" />
    </AppShell>
  )
}
