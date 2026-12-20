import Link from 'next/link'
import CreditLine from '@/components/series/CreditLine'
import { characterHref, characterName, codeToSlug, personHref, splitVariant, storyHref, type Role } from '@/lib/inducks-shared'
import type { Messages } from '@/lib/i18n/messages'

export type NewIssue = { code: string; publicationCode: string; publicationTitle: string; number: string; title: string | null; date: string | null }
export type NewStory = { code: string; kind: string; title: string | null; originalTitle: string | null; firstDate: string | null; credits: { code: string; name: string; role: Role }[] }
export type NewPerson = { code: string; name: string; country: string | null; storyCount: number }
export type NewCharacter = { code: string; name: string; nameDe: string | null; storyCount: number }
export type Release = {
  id: string
  createdAt: Date
  baseline: boolean
  issueCount: number
  storyCount: number
  peopleCount: number
  characterCount: number
  newIssueTotal: number
  newStoryTotal: number
  newIssues: unknown
  newStories: unknown
  newPeople: unknown
  newCharacters: unknown
}

const SHOWN_STORIES = 25

/** One weekly update: what came in, grouped */
export default function ReleaseCard({ release, messages, locale }: { release: Release; messages: Messages; locale: string }) {
  const R = messages.releases
  const fmt = (n: number) => n.toLocaleString(locale)
  const dateOf = (d: Date) => new Date(d).toLocaleDateString(locale === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  const issues = release.newIssues as NewIssue[]
  const stories = release.newStories as NewStory[]
  const people = release.newPeople as NewPerson[]
  const characters = release.newCharacters as NewCharacter[]
  // Issues grouped by series
  const bySeries = new Map<string, { title: string; numbers: string[] }>()
  for (const i of issues) {
    const g = bySeries.get(i.publicationCode) ?? { title: i.publicationTitle, numbers: [] }
    const base = splitVariant(i.number).base
    if (!g.numbers.includes(base)) g.numbers.push(base)
    bySeries.set(i.publicationCode, g)
  }
  return (
    <li className="rounded-3xl bg-[var(--bg-secondary)] p-5 sm:p-7">
      <header className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-[var(--text-primary)]">
          {release.baseline ? R.baseline : R.update.replace('{date}', dateOf(release.createdAt))}
        </h2>
        {release.baseline && <span className="text-sm text-[var(--text-muted)]">{dateOf(release.createdAt)}</span>}
      </header>

      {!release.baseline && (
        <div className="mb-5 flex flex-wrap gap-2">
          {[
            [release.newIssueTotal, R.plusIssues],
            [release.newStoryTotal, R.plusStories],
            [people.length, R.plusPeople],
            [characters.length, R.plusCharacters],
          ]
            .filter(([n]) => (n as number) > 0)
            .map(([n, label]) => (
              <span key={label as string} className="rounded-full bg-[var(--accent-color)] px-3 py-1 text-sm font-bold text-[var(--accent-ink)]">
                {(label as string).replace('{n}', fmt(n as number))}
              </span>
            ))}
        </div>
      )}

      {release.baseline && <p className="mb-3 text-[var(--text-secondary)]">{R.baselineBody}</p>}

      {bySeries.size > 0 && (
        <section className="mb-5">
          <h3 className="mb-2 font-bold text-[var(--text-primary)]">{R.newIssues}</h3>
          <ul className="space-y-1 text-sm">
            {[...bySeries.entries()].map(([code, g]) => (
              <li key={code}>
                <Link href={`/series/${codeToSlug(code)}`} className="font-medium text-[var(--text-primary)] hover:underline">
                  {g.title}
                </Link>{' '}
                <span className="text-[var(--text-secondary)]">{g.numbers.join(', ')}</span>
              </li>
            ))}
          </ul>
          {release.newIssueTotal > issues.length && <p className="mt-1 text-xs text-[var(--text-muted)]">{R.more.replace('{n}', fmt(release.newIssueTotal - issues.length))}</p>}
        </section>
      )}

      {stories.length > 0 && (
        <section className="mb-5">
          <h3 className="mb-2 font-bold text-[var(--text-primary)]">{R.newStories}</h3>
          <StoryItems stories={stories.slice(0, SHOWN_STORIES)} coverLabel={messages.stories.coverDrawing} />
          {stories.length > SHOWN_STORIES && (
            <details className="mt-2">
              <summary className="cursor-pointer text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">{R.showAll}</summary>
              <div className="mt-2">
                <StoryItems stories={stories.slice(SHOWN_STORIES)} coverLabel={messages.stories.coverDrawing} />
              </div>
            </details>
          )}
          {release.newStoryTotal > stories.length && <p className="mt-1 text-xs text-[var(--text-muted)]">{R.more.replace('{n}', fmt(release.newStoryTotal - stories.length))}</p>}
        </section>
      )}

      {people.length > 0 && (
        <section className="mb-5">
          <h3 className="mb-2 font-bold text-[var(--text-primary)]">{R.newPeople}</h3>
          <Chips items={people.map((p) => ({ key: p.code, href: personHref(p.code), label: p.name }))} />
        </section>
      )}
      {characters.length > 0 && (
        <section className="mb-5">
          <h3 className="mb-2 font-bold text-[var(--text-primary)]">{R.newCharacters}</h3>
          <Chips items={characters.map((c) => ({ key: c.code, href: characterHref(c.code), label: characterName(c, locale) }))} />
        </section>
      )}

      <p className="text-xs text-[var(--text-muted)]">
        {R.totals
          .replace('{issues}', fmt(release.issueCount))
          .replace('{stories}', fmt(release.storyCount))
          .replace('{people}', fmt(release.peopleCount))
          .replace('{characters}', fmt(release.characterCount))}
      </p>
    </li>
  )
}

function StoryItems({ stories, coverLabel }: { stories: NewStory[]; coverLabel: string }) {
  return (
    <ul className="space-y-2 text-sm">
      {stories.map((s) => (
        <li key={s.code}>
          <Link href={storyHref(s.code)} className="font-medium text-[var(--text-primary)] hover:underline">
            {s.title || s.originalTitle || (s.kind === 'c' ? coverLabel : s.code)}
          </Link>
          {s.firstDate && /^\d{4}/.test(s.firstDate) && <span className="ml-2 text-xs text-[var(--text-muted)]">{s.firstDate.slice(0, 4)}</span>}
          <CreditLine credits={s.credits} />
        </li>
      ))}
    </ul>
  )
}

function Chips({ items }: { items: { key: string; href: string; label: string }[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((i) => (
        <Link key={i.key} href={i.href} className="rounded-full bg-[var(--bg-primary)] px-3 py-1.5 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]">
          {i.label}
        </Link>
      ))}
    </div>
  )
}
