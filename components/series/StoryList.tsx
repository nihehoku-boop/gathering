import Link from 'next/link'
import { storyHref } from '@/lib/inducks-shared'
import type { Credit } from '@/lib/inducks-queries'
import CreditLine from './CreditLine'
import type { Messages } from '@/lib/i18n/messages'

export type StoryRow = { code: string; kind: string; title: string | null; originalTitle: string | null; firstDate: string | null; pages: number | null; germanCount: number; credits: Credit[] }

/** Stories with their makers, used on person and character pages */
export default function StoryList({ stories, messages }: { stories: StoryRow[]; messages: Messages }) {
  const T = messages.stories
  return (
    <ul className="divide-y divide-[var(--border-color)] overflow-hidden rounded-2xl bg-[var(--bg-secondary)]">
      {stories.map((s) => (
        <li key={s.code} className="flex gap-4 px-4 py-3 hover:bg-[var(--bg-tertiary)]">
          <span className="w-12 shrink-0 pt-0.5 font-display text-sm font-bold tabular-nums text-[var(--text-muted)]">{s.firstDate && /^\d{4}/.test(s.firstDate) ? s.firstDate.slice(0, 4) : ''}</span>
          <span className="min-w-0 flex-1">
            <Link href={storyHref(s.code)} className="font-medium text-[var(--text-primary)] hover:underline">
              {s.title || s.originalTitle || (s.kind === 'c' ? T.coverDrawing : s.code)}
            </Link>
            {s.kind === 'c' && <span className="ml-2 rounded-full bg-[var(--bg-primary)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">{T.cover}</span>}
            {s.title && s.originalTitle && s.originalTitle !== s.title && <span className="block truncate text-xs italic text-[var(--text-muted)]">{s.originalTitle}</span>}
            <CreditLine credits={s.credits} />
          </span>
          <span className="hidden shrink-0 text-right text-xs text-[var(--text-secondary)] sm:block">
            {s.germanCount === 1 ? T.printingsOne : T.printings.replace('{n}', String(s.germanCount))}
            {s.pages ? <span className="block text-[var(--text-muted)]">{T.pages.replace('{n}', String(s.pages))}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  )
}
