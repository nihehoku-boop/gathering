'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Check, Heart } from 'lucide-react'
import { skipOptimization } from '@/lib/image-hosts'

type Labels = { series: string; owned: string; wish: string; hint: string; missing: string }

/** Ten real volumes to tick off, with the progress and wishlist the app would show. */
export default function ShelfDemo({ shelf, labels }: { shelf: { image: string; number: number }[]; labels: Labels }) {
  const [owned, setOwned] = useState(() => new Set(shelf.filter((_, i) => ![2, 5, 8].includes(i)).map((s) => s.number)))
  if (shelf.length === 0) return null
  const percent = Math.round((owned.size / shelf.length) * 100)
  const toggle = (n: number) =>
    setOwned((prev) => {
      const next = new Set(prev)
      if (next.has(n)) next.delete(n)
      else next.add(n)
      return next
    })
  const missing = shelf.length - owned.size

  return (
    <div className="rounded-[28px] bg-[var(--bg-secondary)] p-5 sm:p-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-sm text-[var(--text-muted)]">{labels.series}</div>
          <div className="text-sm text-[var(--text-secondary)]">{labels.hint}</div>
        </div>
        <div className="flex items-end gap-5">
          <div className="flex items-center gap-2 rounded-full bg-[var(--bg-primary)] px-3 py-1.5 text-sm text-[var(--text-secondary)]">
            <Heart className="h-4 w-4 text-[#FF8FB8]" fill={missing ? '#FF8FB8' : 'none'} />
            <span className="tabular-nums">{missing}</span> {labels.wish}
          </div>
          <div className="font-display text-5xl font-extrabold leading-none tracking-[-0.04em] tabular-nums text-[var(--text-primary)]">{percent}%</div>
        </div>
      </div>
      <div className="mb-5 flex gap-[3px]">
        {shelf.map((s) => (
          <span
            key={s.number}
            className="h-2 flex-1 rounded-full transition-colors duration-300"
            style={{ background: owned.has(s.number) ? 'var(--accent-color)' : 'var(--track-color)' }}
          />
        ))}
      </div>
      <div className="grid grid-cols-5 gap-2 sm:gap-3">
        {shelf.map((s) => {
          const has = owned.has(s.number)
          return (
            <button
              key={s.number}
              type="button"
              onClick={() => toggle(s.number)}
              aria-pressed={has}
              aria-label={`${s.number}: ${has ? labels.owned : labels.missing}`}
              className={`group relative aspect-[2/3] overflow-hidden rounded-lg transition-all duration-300 hover:-translate-y-1 active:scale-95 ${
                has ? 'shadow-[0_12px_26px_rgba(0,0,0,0.35)]' : 'outline-dashed outline-2 -outline-offset-2 outline-[var(--border-hover)]'
              }`}
            >
              <Image
                src={s.image}
                alt=""
                fill
                sizes="120px"
                className={`object-cover transition-all duration-300 ${has ? '' : 'opacity-30 grayscale'}`}
                unoptimized={skipOptimization(s.image)}
              />
              <span
                className={`absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full transition-all duration-300 ${
                  has ? 'scale-100 bg-[var(--accent-color)] text-[var(--accent-ink)]' : 'scale-75 bg-[var(--bg-primary)] text-[var(--text-muted)] opacity-0 group-hover:opacity-100'
                }`}
              >
                <Check className="h-3.5 w-3.5" strokeWidth={3.5} />
              </span>
              <span className="absolute bottom-1.5 left-1.5 rounded-md bg-black/60 px-1.5 text-xs font-bold text-white">{s.number}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
