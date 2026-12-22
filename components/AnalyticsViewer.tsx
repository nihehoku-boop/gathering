'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'

interface Analytics {
  period: string
  overview: {
    users: number
    newUsers: number
    confirmedUsers: number
    collectors: number
    collections: number
    newCollections: number
    items: number
    ownedItems: number
    wishlistItems: number
    communityLists: number
    openReports: number
  }
  weeks: { week: string; count: number }[]
  topLists: { name: string; users: number }[]
}

const PERIODS: [string, string, string][] = [
  ['7d', '7 Tage', 'in 7 Tagen'],
  ['30d', '30 Tage', 'in 30 Tagen'],
  ['90d', '90 Tage', 'in 90 Tagen'],
  ['all', 'Gesamt', 'insgesamt'],
]
const n = (v: number) => v.toLocaleString('de-DE')

/** Key numbers for the admin: accounts, collecting activity, lists in use */
export default function AnalyticsViewer() {
  const [period, setPeriod] = useState('30d')
  const [data, setData] = useState<Analytics | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelled = false
    setError(false)
    fetch(`/api/admin/analytics?period=${period}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => !cancelled && setData(d))
      .catch(() => !cancelled && setError(true))
    return () => {
      cancelled = true
    }
  }, [period])

  const inPeriod = PERIODS.find(([p]) => p === period)?.[2] ?? ''
  const o = data?.overview
  const max = Math.max(1, ...(data?.weeks.map((w) => w.count) ?? [1]))

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold text-[var(--text-primary)]">Zahlen</h2>
        <div className="flex gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-1">
          {PERIODS.map(([p, l]) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`rounded-md px-3 py-1.5 text-sm smooth-transition ${
                period === p ? 'bg-[var(--accent-color)] text-[var(--accent-ink)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <p className="py-10 text-center text-[var(--text-secondary)]">Zahlen konnten nicht geladen werden.</p>
      ) : !o || data.period !== period ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-text)]" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Konten" value={n(o.users)} note={`+${n(o.newUsers)} ${inPeriod}`} />
            <Stat label="Sammeln wirklich" value={n(o.collectors)} note={`${n(o.confirmedUsers)} mit bestätigter E-Mail`} />
            <Stat label="Sammlungen" value={n(o.collections)} note={`+${n(o.newCollections)} ${inPeriod}`} />
            <Stat label="Hefte im Besitz" value={n(o.ownedItems)} note={`von ${n(o.items)} Einträgen`} />
            <Stat label="Fertige Listen genutzt" value={n(data.topLists.reduce((sum, l) => sum + l.users, 0))} note="Sammlungen aus fertigen Listen" />
            <Stat label="Auf Wunschlisten" value={n(o.wishlistItems)} />
            <Stat label="Community-Listen" value={n(o.communityLists)} />
            <Stat label="Offene Meldungen" value={n(o.openReports)} highlight={o.openReports > 0} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-4">
              <h3 className="mb-3 font-semibold text-[var(--text-primary)]">Neue Konten pro Woche</h3>
              <div className="flex h-32 items-end gap-1.5" role="img" aria-label="Neue Konten pro Woche, letzte 12 Wochen">
                {data.weeks.map((w) => (
                  <div key={w.week} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`Woche ab ${w.week}: ${w.count}`}>
                    <span className="text-[10px] tabular-nums text-[var(--text-secondary)]">{w.count || ''}</span>
                    <div className="w-full rounded-t bg-[var(--accent-color)]" style={{ height: `${(w.count / max) * 100}%`, minHeight: w.count ? 3 : 1 }} />
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-[var(--text-secondary)]">Letzte 12 Wochen</p>
            </section>

            <section className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-4">
              <h3 className="mb-3 font-semibold text-[var(--text-primary)]">Beliebteste fertige Listen</h3>
              {data.topLists.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">Noch keine Sammlung aus einer fertigen Liste.</p>
              ) : (
                <ol className="space-y-1.5">
                  {data.topLists.map((l, i) => (
                    <li key={l.name + i} className="flex items-center justify-between gap-3 text-sm">
                      <span className="truncate text-[var(--text-primary)]">
                        <span className="mr-2 tabular-nums text-[var(--text-secondary)]">{i + 1}.</span>
                        {l.name}
                      </span>
                      <span className="shrink-0 tabular-nums text-[var(--text-secondary)]">{l.users} Nutzer</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Besucherzahlen und Seitenaufrufe stehen in Vercel Analytics (nur von Besuchern, die zugestimmt haben).
          </p>
        </>
      )}
    </div>
  )
}

function Stat({ label, value, note, highlight }: { label: string; value: string; note?: string; highlight?: boolean }) {
  return (
    <div className={`rounded-xl border bg-[var(--bg-secondary)] p-4 ${highlight ? 'border-amber-500/60' : 'border-[var(--border-color)]'}`}>
      <p className="text-sm text-[var(--text-secondary)]">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-[var(--text-primary)]">{value}</p>
      {note && <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{note}</p>}
    </div>
  )
}
