'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { BookOpen } from 'lucide-react'
import { useI18n } from '@/lib/i18n/client'
import { SearchField, Segmented, EmptyState, TileSkeletons, btn } from '@/components/ui/controls'
import { SortSelect, skipOptimization } from '@/components/catalog/CatalogCard'
import InducksCredit from './InducksCredit'
import type { SeriesSummary } from '@/lib/series-data'

type Kind = 'all' | 'pocket' | 'magazine' | 'album' | 'oneshot' | 'other'
type Sort = 'popular' | 'started' | 'startedOld' | 'title' | 'issues' | 'newest'

const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export default function SeriesCatalog({ initial, initialQuery = '' }: { initial?: SeriesSummary[]; initialQuery?: string }) {
  const { messages } = useI18n()
  const S = messages.series
  const [series, setSeries] = useState<SeriesSummary[]>(initial ?? [])
  const [loading, setLoading] = useState(!initial)
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState(initialQuery)
  const [kind, setKind] = useState<Kind>('all')
  const [runningOnly, setRunningOnly] = useState(false)
  const [sort, setSort] = useState<Sort>('popular')

  const load = () => {
    setLoading(true)
    setFailed(false)
    fetch('/api/series')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setSeries)
      .catch(() => setFailed(true))
      .finally(() => setLoading(false))
  }
  // The server already sent the list; only fetch when it did not
  useEffect(() => {
    if (!initial) load()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: series.length }
    for (const s of series) c[s.kind] = (c[s.kind] ?? 0) + 1
    return c
  }, [series])

  const visible = useMemo(() => {
    const q = normalize(query.trim())
    const list = series.filter(
      (s) => (kind === 'all' || s.kind === kind) && (!runningOnly || s.active) && (!q || normalize(s.title).includes(q) || normalize(s.publisher ?? '').includes(q))
    )
    return list.sort((a, b) => {
      if (sort === 'popular') return b.popularity - a.popularity || b.issueCount - a.issueCount
      // Series without a date go last either way
      if (sort === 'started') return (b.firstDate ?? '').localeCompare(a.firstDate ?? '')
      if (sort === 'startedOld') return (a.firstDate ?? '9999').localeCompare(b.firstDate ?? '9999')
      if (sort === 'issues') return b.issueCount - a.issueCount
      if (sort === 'newest') return (b.lastYear ?? '').localeCompare(a.lastYear ?? '') || b.issueCount - a.issueCount
      return a.title.localeCompare(b.title, 'de')
    })
  }, [series, query, kind, runningOnly, sort])

  const kinds: Kind[] = ['all', 'pocket', 'magazine', 'album', 'oneshot', 'other']

  return (
    <div>
      <div className="mb-5">
        <Segmented<Kind>
          value={kind}
          onChange={setKind}
          label={S.kinds.all}
          options={kinds.filter((k) => k === 'all' || counts[k]).map((k) => ({ value: k, label: `${S.kinds[k]} ${counts[k] ?? 0}` }))}
        />
      </div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <SearchField value={query} onChange={setQuery} placeholder={S.search} label={S.search} className="w-full sm:w-[320px]" />
        <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-[var(--border-color)] px-4 text-sm font-medium hover:border-[var(--border-hover)]">
          <input type="checkbox" checked={runningOnly} onChange={(e) => setRunningOnly(e.target.checked)} className="h-4 w-4 accent-[var(--accent-color)]" />
          {S.runningOnly}
        </label>
        <div className="ml-auto">
          <SortSelect<Sort> value={sort} onChange={setSort} options={(['popular', 'started', 'startedOld', 'newest', 'issues', 'title'] as Sort[]).map((v) => ({ value: v, label: S.sort[v] }))} />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
          <TileSkeletons count={12} className="h-[92px]" />
        </div>
      ) : failed ? (
        <EmptyState title={S.loadError} actions={<button type="button" className={btn.ghost} onClick={load}>{S.retry}</button>} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title={S.empty}
          actions={<button type="button" className={btn.ghost} onClick={() => { setQuery(''); setKind('all'); setRunningOnly(false) }}>{S.clear}</button>}
        >
          {S.emptyBody}
        </EmptyState>
      ) : (
        <>
          <p className="mb-4 text-sm text-[var(--text-muted)]">{S.count.replace('{n}', visible.length.toLocaleString())}</p>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((s) => (
              <li key={s.code}>
                <Link
                  href={`/series/${s.slug}`}
                  className="group flex h-full items-center gap-4 rounded-2xl bg-[var(--bg-secondary)] p-3 pr-4 transition-colors hover:bg-[var(--bg-tertiary)]"
                >
                  <span className="relative flex h-[68px] w-[68px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--bg-tertiary)] group-hover:bg-[var(--bg-secondary)]">
                    {s.coverImage ? (
                      <Image src={s.coverImage} alt="" fill sizes="68px" className="object-contain p-1" unoptimized={skipOptimization(s.coverImage)} />
                    ) : (
                      <span className="font-display text-lg font-extrabold tracking-[-0.03em] text-[var(--text-muted)]">{s.code.split('/')[1].slice(0, 4)}</span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 font-semibold leading-snug text-[var(--text-primary)]">{s.title}</span>
                    <span className="mt-1 block truncate text-sm text-[var(--text-secondary)]">
                      {[
                        (s.issueCount === 1 ? S.issuesOne : S.issues.replace('{n}', s.issueCount.toLocaleString())),
                        s.firstYear ? (s.active ? `${s.firstYear}–` : s.lastYear && s.lastYear !== s.firstYear ? `${s.firstYear}–${s.lastYear}` : s.firstYear) : null,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                      {s.active && <span className="rounded-full bg-[var(--accent-color)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-ink)]">{S.running}</span>}
                      {s.coverImage && <span className="rounded-full bg-[var(--bg-primary)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">{S.withCovers}</span>}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <InducksCredit className="mt-10" />
    </div>
  )
}
