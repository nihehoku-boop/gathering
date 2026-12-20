'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useI18n } from '@/lib/i18n/client'
import { SearchField, btn } from '@/components/ui/controls'
import StoryList, { type StoryRow } from './StoryList'

type Count = { code: string; n: number }
type Sort = 'printed' | 'oldest' | 'newest'

/**
 * Timeline per decade plus the full story list of a person or character,
 * filtered on the server and loaded 50 at a time.
 */
export default function StoryExplorer({
  scope,
  decades,
  series,
  roles,
}: {
  scope: { person: string } | { character: string }
  decades: Count[]
  series: (Count & { title: string })[]
  roles?: Count[] // only for people
}) {
  const { messages, locale } = useI18n()
  const T = messages.stories
  const P = T.profile
  const [q, setQ] = useState('')
  const [decade, setDecade] = useState('')
  const [role, setRole] = useState('')
  const [seriesCode, setSeriesCode] = useState('')
  const [sort, setSort] = useState<Sort>('printed')
  const [stories, setStories] = useState<StoryRow[]>([])
  const [total, setTotal] = useState<number | null>(null)
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(false)
  const request = useRef(0)
  const listTop = useRef<HTMLDivElement>(null)

  const load = useCallback(
    async (nextPage: number) => {
      const id = ++request.current
      setLoading(true)
      const params = new URLSearchParams()
      if ('person' in scope) params.set('person', scope.person)
      else params.set('character', scope.character)
      if (q.trim()) params.set('q', q.trim())
      if (decade) params.set('decade', decade)
      if (role) params.set('role', role)
      if (seriesCode) params.set('series', seriesCode)
      params.set('sort', sort)
      params.set('page', String(nextPage))
      try {
        const res = await fetch(`/api/catalog/stories?${params}`)
        const data = (await res.json()) as { stories: StoryRow[]; total: number }
        if (id !== request.current) return // a newer request has started
        setStories((prev) => (nextPage === 0 ? data.stories : [...prev, ...data.stories]))
        setTotal(data.total)
        setPage(nextPage)
      } finally {
        if (id === request.current) setLoading(false)
      }
    },
    [scope, q, decade, role, seriesCode, sort]
  )

  // New filters: start over (search waits for typing to pause)
  useEffect(() => {
    const t = setTimeout(() => load(0), q ? 300 : 0)
    return () => clearTimeout(t)
  }, [load, q])

  const decadeLabel = (code: string) => (locale === 'de' ? `${code}er` : `${code}s`)
  const max = Math.max(1, ...decades.map((d) => d.n))
  const filtered = !!(q || decade || role || seriesCode)
  const pickDecade = (d: string) => {
    setDecade((cur) => (cur === d ? '' : d))
    listTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const select = 'h-10 rounded-full border border-[var(--border-color)] bg-transparent px-3 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--border-hover)] focus:outline-none'

  return (
    <div>
      {decades.length > 1 && (
        <section className="mb-10">
          <h2 className="mb-1 text-lg font-bold text-[var(--text-primary)]">{P.timeline}</h2>
          <p className="mb-4 text-sm text-[var(--text-muted)]">{P.timelineHint}</p>
          <div className="flex h-40 items-end gap-1.5 sm:gap-2" role="group" aria-label={P.timeline}>
            {decades.map((d) => {
              const active = decade === d.code
              return (
                <button
                  key={d.code}
                  type="button"
                  onClick={() => pickDecade(d.code)}
                  aria-pressed={active}
                  title={`${decadeLabel(d.code)}: ${d.n.toLocaleString(locale)}`}
                  className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
                >
                  <span className="text-[11px] tabular-nums text-[var(--text-muted)] group-hover:text-[var(--text-primary)]">{d.n.toLocaleString(locale)}</span>
                  <span
                    className={`w-full rounded-t-md transition-colors ${active ? 'bg-[var(--accent-color)]' : decade ? 'bg-[var(--bg-tertiary)] group-hover:bg-[color-mix(in_srgb,var(--accent-color)_60%,transparent)]' : 'bg-[color-mix(in_srgb,var(--accent-color)_45%,transparent)] group-hover:bg-[var(--accent-color)]'}`}
                    style={{ height: `${Math.max(4, (d.n / max) * 100)}%` }}
                  />
                  <span className={`text-[11px] tabular-nums ${active ? 'font-bold text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>{`'${d.code.slice(2)}`}</span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      <div ref={listTop} className="scroll-mt-20">
        <h2 className="mb-3 text-lg font-bold text-[var(--text-primary)]">{P.allStories}</h2>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <SearchField value={q} onChange={setQ} placeholder={P.search} label={P.search} className="w-full sm:w-[260px]" />
          <select value={decade} onChange={(e) => setDecade(e.target.value)} className={select} aria-label={P.anyDecade}>
            <option value="">{P.anyDecade}</option>
            {decades.map((d) => (
              <option key={d.code} value={d.code}>
                {decadeLabel(d.code)}
              </option>
            ))}
          </select>
          {roles && roles.length > 1 && (
            <select value={role} onChange={(e) => setRole(e.target.value)} className={select} aria-label={P.anyRole}>
              <option value="">{P.anyRole}</option>
              {roles.map((r) => (
                <option key={r.code} value={r.code}>
                  {T.roles[r.code as 'w' | 'p' | 'a' | 'i']} ({r.n.toLocaleString(locale)})
                </option>
              ))}
            </select>
          )}
          {series.length > 0 && (
            <select value={seriesCode} onChange={(e) => setSeriesCode(e.target.value)} className={`${select} max-w-[220px]`} aria-label={P.anySeries}>
              <option value="">{P.anySeries}</option>
              {series.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.title}
                </option>
              ))}
            </select>
          )}
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className={`${select} sm:ml-auto`} aria-label={P.sortPrinted}>
            <option value="printed">{P.sortPrinted}</option>
            <option value="oldest">{P.sortOldest}</option>
            <option value="newest">{P.sortNewest}</option>
          </select>
        </div>

        <div className="mb-3 flex items-center gap-3 text-sm text-[var(--text-muted)]" aria-live="polite">
          {total !== null && (total === 1 ? P.resultsOne : P.results.replace('{n}', total.toLocaleString(locale)))}
          {filtered && (
            <button
              type="button"
              className="underline underline-offset-2 hover:text-[var(--text-primary)]"
              onClick={() => {
                setQ('')
                setDecade('')
                setRole('')
                setSeriesCode('')
              }}
            >
              {P.clear}
            </button>
          )}
        </div>

        {total === 0 && !loading ? (
          <p className="rounded-2xl bg-[var(--bg-secondary)] px-4 py-6 text-[var(--text-secondary)]">{P.noResults}</p>
        ) : (
          <div className={loading && page === 0 ? 'opacity-60 transition-opacity' : ''} aria-busy={loading}>
            {stories.length > 0 ? <StoryList stories={stories} messages={messages} /> : <div className="h-64 animate-pulse rounded-2xl bg-[var(--bg-secondary)]" />}
          </div>
        )}
        {total !== null && stories.length < total && (
          <div className="mt-4 flex justify-center">
            <button type="button" className={btn.ghost} disabled={loading} onClick={() => load(page + 1)}>
              {P.loadMore}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
