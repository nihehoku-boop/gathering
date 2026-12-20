'use client'

import { useEffect, useState } from 'react'
import { useI18n } from '@/lib/i18n/client'
import { ACHIEVEMENTS, getRarityColor, localDescription, localName, type Achievement, type AchievementMetric } from '@/lib/achievements'

const CATEGORIES: Achievement['category'][] = ['collection', 'series', 'stories', 'people', 'special']

/** Checks the collection on open, then shows every achievement with its progress */
export default function AchievementsBoard({ preview }: { preview?: { achievements: string[]; metrics: Partial<Record<AchievementMetric, number>> } }) {
  const { messages, locale } = useI18n()
  const A = messages.achievementsPage
  const [unlocked, setUnlocked] = useState<string[] | null>(preview?.achievements ?? null)
  const [metrics, setMetrics] = useState<Partial<Record<AchievementMetric, number>>>(preview?.metrics ?? {})
  const [fresh, setFresh] = useState<string[]>([])
  const fmt = (n: number) => n.toLocaleString(locale === 'de' ? 'de-DE' : 'en-US')

  useEffect(() => {
    if (preview) return
    let alive = true
    fetch('/api/user/check-achievements', { method: 'POST' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => {
        if (!alive) return
        setUnlocked(data.achievements ?? [])
        setMetrics(data.metrics ?? {})
        setFresh(data.newlyUnlockedAchievements ?? [])
      })
      .catch(() =>
        fetch('/api/user/achievements')
          .then((r) => r.json())
          .then((data) => alive && setUnlocked(data.achievements ?? []))
          .catch(() => alive && setUnlocked([]))
      )
    return () => {
      alive = false
    }
  }, [preview])

  if (unlocked === null) return <p className="py-16 text-center text-[var(--text-secondary)]">{A.loading}</p>

  const done = ACHIEVEMENTS.filter((x) => unlocked.includes(x.id))
  const percent = Math.round((done.length / ACHIEVEMENTS.length) * 100)
  const freshNames = ACHIEVEMENTS.filter((x) => fresh.includes(x.id)).map((x) => `${x.badge} ${localName(x, locale)}`)

  return (
    <div className="space-y-10 pb-16">
      <section className="rounded-[24px] bg-[var(--bg-secondary)] p-6">
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <span className="font-semibold">{A.unlocked.replace('{n}', String(done.length)).replace('{total}', String(ACHIEVEMENTS.length))}</span>
          <span className="font-display text-3xl font-extrabold text-[var(--accent-text)]">{percent}%</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-[var(--bg-tertiary)]">
          <div className="h-full rounded-full bg-[var(--accent-color)] transition-[width] duration-500" style={{ width: `${percent}%` }} />
        </div>
        {freshNames.length > 0 && <p className="mt-4 text-sm font-semibold text-[var(--accent-text)]">{A.newOnes.replace('{names}', freshNames.join(', '))}</p>}
      </section>

      {CATEGORIES.map((category) => {
        const list = ACHIEVEMENTS.filter((x) => x.category === category)
        return (
          <section key={category}>
            <h2 className="mb-4 flex items-baseline gap-3 text-2xl font-bold tracking-[-0.02em]">
              {A[category]}
              <span className="text-sm font-medium text-[var(--text-muted)]">
                {list.filter((x) => unlocked.includes(x.id)).length} / {list.length}
              </span>
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((x) => {
                const isDone = unlocked.includes(x.id)
                const value = metrics[x.metric]
                const color = getRarityColor(x.rarity)
                return (
                  <div
                    key={x.id}
                    className={`flex gap-4 rounded-[20px] border p-4 ${isDone ? 'border-[color-mix(in_srgb,var(--accent-color)_45%,transparent)] bg-[var(--bg-secondary)]' : 'border-[var(--border-color)] bg-transparent'}`}
                  >
                    <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-tertiary)] text-2xl ${isDone ? '' : 'grayscale opacity-50'}`}>{x.badge}</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className={`font-semibold ${isDone ? '' : 'text-[var(--text-secondary)]'}`}>{localName(x, locale)}</h3>
                        <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ color, backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)` }}>
                          {A[x.rarity]}
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm text-[var(--text-secondary)]">{localDescription(x, locale)}</p>
                      {isDone ? (
                        <p className="mt-2 text-xs font-semibold text-[var(--accent-text)]">✓ {A.done}</p>
                      ) : value !== undefined ? (
                        <div className="mt-2.5">
                          <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-tertiary)]">
                            <div className="h-full rounded-full bg-[var(--accent-color)]" style={{ width: `${Math.min(100, (value / x.goal) * 100)}%` }} />
                          </div>
                          <p className="mt-1 text-xs tabular-nums text-[var(--text-muted)]">{A.progress.replace('{n}', fmt(Math.min(value, x.goal))).replace('{goal}', fmt(x.goal))}</p>
                        </div>
                      ) : null}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}
