'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useI18n } from '@/lib/i18n/client'
import { ExternalLink } from 'lucide-react'
import { inducksStoryUrl, storyHref } from '@/lib/inducks-shared'
import type { IssueContent } from '@/lib/inducks-queries'
import CreditLine from './CreditLine'

type CoverVariant = {
  code: string
  variant: string | null
  comment: string | null
  image?: string | null
  reissue?: boolean
}

const FIRST = 8

/** "Inhalt" in the item panel of a collection: the stories in this comic, from Inducks */
export default function ItemStories({
  itemId,
  onFieldsChange,
  src,
}: {
  itemId: string
  onFieldsChange?: (customFields: string) => void
  /** Where to read the stories from; set for shared collections, which visitors only look at */
  src?: string
}) {
  const readOnly = Boolean(src)
  const { messages } = useI18n()
  const T = messages.stories
  const V = messages.series.coverPick
  const [data, setData] = useState<{
    issue: { series: string; number: string } | null
    contents: IssueContent[]
    variants?: CoverVariant[]
    ownedVariant?: string | null
  } | null>(null)
  const [owned, setOwned] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    let cancelled = false
    setData(null)
    setShowAll(false)
    fetch(src ?? `/api/items/${itemId}/stories`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled) return
        setData(d ?? { issue: null, contents: [] })
        setOwned(d?.ownedVariant ?? null)
      })
      .catch(() => !cancelled && setData({ issue: null, contents: [] }))
    return () => {
      cancelled = true
    }
  }, [itemId, src])

  if (!data) return <div className="mt-5 h-20 animate-pulse rounded-xl bg-[var(--cv-line)]" aria-busy="true" />
  // Nothing to show for items we cannot match to an Inducks issue
  if (!data.issue) return null

  const variants = data.variants ?? []
  const pickVariant = async (code: string) => {
    if (readOnly) return
    const next = owned === code ? null : code // a second click clears the choice
    const before = owned
    setOwned(next)
    setSaving(true)
    try {
      const res = await fetch(`/api/items/${itemId}/variant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: next }),
      })
      if (!res.ok) throw new Error()
      const saved = (await res.json()) as { customFields: string }
      onFieldsChange?.(saved.customFields)
    } catch {
      setOwned(before)
    } finally {
      setSaving(false)
    }
  }
  const ownedComment = variants.find((v) => v.code === owned)?.comment
  // Show the covers as pictures when we have at least one of them
  const withPictures = variants.some((v) => v.image)
  const variantBlock = variants.length > 0 && !readOnly && (
    <section className="mt-5 border-t border-[var(--cv-line)] pt-[11px]">
      <h3 className="text-[var(--cv-muted)]">{V.yourCover}</h3>
      <div role="group" aria-label={V.yourCover} className={`mt-2 flex flex-wrap ${withPictures ? 'gap-3' : 'gap-1.5'}`} aria-busy={saving}>
        {variants.map((v) => {
          const active = owned === v.code
          const label = v.reissue ? messages.series.reissue : v.variant ?? messages.series.regular
          if (withPictures)
            return (
              <button
                key={v.code}
                type="button"
                onClick={() => pickVariant(v.code)}
                aria-pressed={active}
                aria-label={`${V.yourCover}: ${label}`}
                title={v.comment ?? undefined}
                className="group flex w-[64px] flex-col items-center gap-1"
              >
                <span
                  className={`relative block aspect-[2/3] w-full overflow-hidden rounded-md bg-[var(--cv-line)] transition-[outline-color] ${
                    active
                      ? 'outline outline-2 outline-offset-2 outline-[var(--cv-accent)]'
                      : 'outline outline-2 outline-offset-2 outline-transparent group-hover:outline-[var(--cv-line)]'
                  }`}
                >
                  {v.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={v.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                  ) : (
                    <span className="absolute inset-0 flex items-center justify-center px-1 text-center text-[10px] text-[var(--cv-muted)]">{V.noPicture}</span>
                  )}
                </span>
                <span className={`text-xs font-semibold ${active ? 'text-[var(--cv-ink)]' : 'text-[var(--cv-muted)]'}`}>{label}</span>
              </button>
            )
          return (
            <button
              key={v.code}
              type="button"
              onClick={() => pickVariant(v.code)}
              aria-pressed={active}
              title={v.comment ?? undefined}
              className={`min-w-9 rounded-full px-3 py-1 text-sm font-semibold transition-colors ${
                active
                  ? 'bg-[var(--cv-accent)] text-[var(--cv-accent-ink)]'
                  : 'bg-[var(--cv-line)] text-[var(--cv-ink)] hover:bg-[color-mix(in_srgb,var(--cv-accent)_35%,var(--cv-line))]'
              }`}
            >
              {label}
            </button>
          )
        })}
      </div>
      <p className="mt-2 text-xs text-[var(--cv-muted)]">{owned ? (ownedComment ?? V.saved) : V.pickHint}</p>
    </section>
  )
  if (!data.contents.length) return variantBlock || null

  const stories = data.contents.filter((c) => c.story.kind === 'n')
  const shown = showAll ? stories : stories.slice(0, FIRST)
  return (
    <>
      {variantBlock}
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
              <a
                href={inducksStoryUrl(item.story.code)}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-1.5 inline-flex align-middle text-[var(--cv-muted)] hover:text-[var(--cv-ink)]"
                title={T.moreOnInducks}
                aria-label={`${T.moreOnInducks}: ${item.title || item.story.title || item.story.code}`}
              >
                <ExternalLink className="h-3 w-3" />
              </a>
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
    </>
  )
}
