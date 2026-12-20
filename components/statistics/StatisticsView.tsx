import Link from 'next/link'
import InducksCredit from '@/components/series/InducksCredit'
import { getMessages } from '@/lib/i18n/messages'
import type { Locale } from '@/lib/i18n/config'
import type { CollectorProfile, NamedCount } from '@/lib/collector-stats'
import { characterHref, characterName, personHref } from '@/lib/inducks-shared'

/** The statistics page body for one collector */
export default function StatisticsView({ p, locale }: { p: CollectorProfile; locale: string }) {
  const S = getMessages(locale as Locale).stats
  const fmt = (n: number) => n.toLocaleString(locale === 'de' ? 'de-DE' : 'en-US')
  const hasData = p.ownedItems > 0
  return (
    <>
      {!hasData ? (
        <p className="max-w-xl rounded-2xl bg-[var(--bg-secondary)] p-6 text-[var(--text-secondary)]">{S.empty}</p>
      ) : (
        <div className="space-y-12 pb-16">
          {/* The big numbers */}
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label={S.issues} value={fmt(p.ownedItems)} hint={S.ofTotal.replace('{n}', fmt(p.totalItems))} />
            <Tile label={S.stories} value={fmt(p.stories)} hint={p.strips ? S.strips.replace('{n}', fmt(p.strips)) : undefined} />
            <Tile label={S.pages} value={fmt(p.pages)} hint={S.pagesHint.replace('{n}', fmt(Math.round(p.pages / 60)))} />
            <Tile label={S.artists} value={fmt(p.artistCount)} hint={S.artistsHint} />
          </section>

          {/* People and characters */}
          <section className="grid gap-4 lg:grid-cols-3">
            <Ranking title={S.topArtists} rows={p.artists} unit={S.storiesUnit} href={personHref} fmt={fmt} />
            <Ranking title={S.topWriters} rows={p.writers} unit={S.storiesUnit} href={personHref} fmt={fmt} />
            <Ranking
              title={S.topCharacters}
              rows={p.characters.map((c) => ({ ...c, name: characterName(c, locale) }))}
              unit={S.appearances}
              href={characterHref}
              fmt={fmt}
            />
          </section>

          {/* Series */}
          <section>
            <h2 className="mb-4 text-2xl font-bold tracking-[-0.02em]">{S.series}</h2>
            <ul className="divide-y divide-[var(--border-color)] border-y border-[var(--border-color)]">
              {p.series
                .filter((s) => s.total > 0)
                .map((s) => (
                  <li key={s.collectionId} className="grid gap-2 py-3.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_15rem] sm:items-center sm:gap-6">
                    <Link href={`/collections/${s.collectionId}`} className="truncate font-semibold hover:underline">
                      {s.name}
                    </Link>
                    <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-tertiary)]">
                      <div className="h-full rounded-full bg-[var(--accent-color)]" style={{ width: `${s.percent}%` }} />
                    </div>
                    <div className="text-sm tabular-nums text-[var(--text-secondary)] sm:text-right">
                      {fmt(s.owned)} / {fmt(s.total)}
                      {s.owned === s.total ? (
                        <span className="ml-2 font-semibold text-[var(--accent-text)]">{S.complete}</span>
                      ) : s.longestRun && s.longestRun.length > 1 ? (
                        <span className="ml-2 text-[var(--text-muted)]">{S.run.replace('{from}', String(s.longestRun.from)).replace('{to}', String(s.longestRun.to))}</span>
                      ) : null}
                    </div>
                  </li>
                ))}
            </ul>
          </section>

          <section className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            {/* Decades */}
            <div className="rounded-[24px] bg-[var(--bg-secondary)] p-6">
              <h2 className="mb-5 text-xl font-bold">{S.decades}</h2>
              {p.decades.length ? (
                <div className="flex h-44 items-end gap-2">
                  {p.decades.map((d) => {
                    const max = Math.max(...p.decades.map((x) => x.count))
                    return (
                      <div key={d.decade} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                        <span className="text-xs tabular-nums text-[var(--text-secondary)]">{fmt(d.count)}</span>
                        <div className="w-full rounded-t-md bg-[var(--accent-color)]" style={{ height: `${Math.max(4, (d.count / max) * 120)}px` }} />
                        <span className="text-xs text-[var(--text-muted)]">{locale === 'de' ? `${String(d.decade).slice(2)}er` : `’${String(d.decade).slice(2)}s`}</span>
                      </div>
                    )
                  })}
                </div>
              ) : null}
            </div>

            {/* Small facts */}
            <div className="rounded-[24px] bg-[var(--bg-secondary)] p-6">
              <h2 className="mb-4 text-xl font-bold">{S.facts}</h2>
              <dl className="space-y-3 text-sm">
                {p.oldest && <Fact label={S.oldest} value={`${p.oldest.title.replace(/^de\//, '')} (${p.oldest.date.slice(0, 4)})`} />}
                <Fact label={S.seriesStarted} value={fmt(p.startedSeries)} />
                <Fact label={S.seriesComplete} value={fmt(p.completeSeries)} />
                <Fact label={S.variants} value={fmt(p.variantsChosen)} />
                <Fact label={S.wishlist} value={fmt(p.wishlistSize)} />
              </dl>
            </div>
          </section>

          <InducksCredit />
        </div>
      )}
    </>
  )
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-[22px] bg-[var(--bg-secondary)] p-5">
      <div className="text-sm text-[var(--text-secondary)]">{label}</div>
      <div className="mt-1 font-display text-3xl font-extrabold tracking-[-0.03em] tabular-nums sm:text-4xl">{value}</div>
      {hint && <div className="mt-1 text-xs text-[var(--text-muted)]">{hint}</div>}
    </div>
  )
}

function Ranking({ title, rows, unit, href, fmt }: { title: string; rows: NamedCount[]; unit: string; href: (code: string) => string; fmt: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.count))
  return (
    <div className="rounded-[24px] bg-[var(--bg-secondary)] p-6">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-bold">{title}</h2>
        <span className="text-xs text-[var(--text-muted)]">{unit}</span>
      </div>
      <ol className="space-y-3">
        {rows.map((r) => (
          <li key={r.code}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <Link href={href(r.code)} className="truncate font-semibold hover:underline">
                {r.name}
              </Link>
              <span className="shrink-0 tabular-nums text-[var(--text-muted)]">{fmt(r.count)}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-tertiary)]">
              <div className="h-full rounded-full bg-[var(--accent-color)]" style={{ width: `${(r.count / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-[var(--text-secondary)]">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  )
}
