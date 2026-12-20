'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useI18n } from '@/lib/i18n/client'
import { storyHref } from '@/lib/inducks-shared'
import type { IssueContent } from '@/lib/inducks-queries'
import CreditLine from './CreditLine'

const FIRST = 8

/** "Inhalt" in the item panel of a collection: the stories in this comic, from Inducks */
export default function ItemStories({ itemId }: { itemId: string }) {
  const { messages } = useI18n()
  const T = messages.stories
  const [data, setData] = useState<{ issue: { series: string; number: string } | null; contents: IssueContent[] } | null>(null)
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    let cancelled = false
    setData(null)
    setShowAll(false)
    fetch(`/api/items/${itemId}/stories`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => !cancelled && setData(d ?? { issue: null, contents: [] }))
      .catch(() => !cancelled && setData({ issue: null, contents: [] }))
    return () => {
      cancelled = true
    }
  }, [itemId])

  if (!data) return <div className="mt-5 h-20 animate-pulse rounded-xl bg-[var(--cv-line)]" aria-busy="true" />
  // Nothing to show for items we cannot match to an Inducks issue
  if (!data.issue || !data.contents.length) return null

  const stories = data.contents.filter((c) => c.story.kind === 'n')
  const shown = showAll ? stories : stories.slice(0, FIRST)
  return (
    <section className="mt-5 border-t border-[var(--cv-line)] pt-[11px]">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="text-[var(--cv-muted)]">{T.contents}</h3>
        <Link href={`/series/${data.issue.series}`} className="text-xs text-[var(--cv-muted)] underline-offset-2 hover:underline">
          {T.inCatalog}
        </Link>
      </div>
      <ol className="space-y-2.5">
        {shown.map((item) => (
          <li key={item.entry} className="text-sm">
            <Link href={storyHref(item.story.code)} className="font-medium hover:underline">
              {item.title || item.story.title || item.story.originalTitle || item.story.code}
            </Link>
            {item.story.pages ? <span className="ml-1.5 text-xs text-[var(--cv-muted)]">{T.pages.replace('{n}', String(item.story.pages))}</span> : null}
            <CreditLine credits={item.credits.filter((c) => c.role === 'w' || c.role === 'a')} />
          </li>
        ))}
      </ol>
      {stories.length > FIRST && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-2 text-sm underline underline-offset-2 hover:text-[var(--cv-accent-text)]">
          {showAll ? T.hideContents : messages.releases.more.replace('{n}', String(stories.length - FIRST))}
        </button>
      )}
    </section>
  )
}
