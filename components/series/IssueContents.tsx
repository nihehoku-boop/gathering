'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useI18n } from '@/lib/i18n/client'
import { storyHref } from '@/lib/inducks-shared'
import type { IssueContent } from '@/lib/inducks-queries'
import CreditLine from './CreditLine'

/** The stories inside one issue, loaded when the row is opened */
export default function IssueContents({ codes }: { codes: string[] }) {
  const { messages } = useI18n()
  const T = messages.stories
  const [items, setItems] = useState<IssueContent[] | null>(null)
  const [failed, setFailed] = useState(false)

  const key = codes.join('|')
  useEffect(() => {
    const qs = key.split('|').map((c) => `code=${encodeURIComponent(c)}`).join('&')
    fetch(`/api/issues/contents?${qs}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setItems)
      .catch(() => setFailed(true))
  }, [key])

  if (failed) return <p className="text-sm text-[var(--text-muted)]">{messages.series.loadError}</p>
  if (!items) return <div className="h-16 animate-pulse rounded-lg bg-[var(--bg-secondary)]" aria-busy="true" />
  if (!items.length) return <p className="text-sm text-[var(--text-muted)]">{T.noContents}</p>

  return (
    <ol className="space-y-2.5">
      {items.map((item) => (
        <li key={item.entry} className="flex gap-3 text-sm">
          <span className="w-14 shrink-0 pt-0.5 text-xs text-[var(--text-muted)]">
            {item.story.kind === 'c' ? T.cover : item.story.pages ? T.pages.replace('{n}', String(item.story.pages)) : ''}
          </span>
          <span className="min-w-0">
            <Link href={storyHref(item.story.code)} className="font-medium text-[var(--text-primary)] hover:underline">
              {item.title || item.story.title || item.story.originalTitle || (item.story.kind === 'c' ? T.coverDrawing : item.story.code)}
            </Link>
            <CreditLine credits={item.credits} />
          </span>
        </li>
      ))}
    </ol>
  )
}

