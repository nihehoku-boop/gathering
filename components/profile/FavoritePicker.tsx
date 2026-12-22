'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Link2, X } from 'lucide-react'
import { useI18n } from '@/lib/i18n/client'
import { FAVORITE_MAX, type Favorite, type FavoriteKind } from '@/lib/profile-theme'
import { cn } from '@/lib/utils'

interface Suggestion {
  code: string
  label: string
  detail?: string | null
}

interface Props {
  kind: FavoriteKind
  value?: Favorite
  placeholder: string
  label: string
  onChange: (value: Favorite | undefined) => void
  className?: string
}

/** Free text, with catalogue suggestions; a picked suggestion links to its page on the profile */
export default function FavoritePicker({ kind, value, placeholder, label, onChange, className }: Props) {
  const { messages, locale } = useI18n()
  const F = messages.profileEditor.fav
  const listId = useId()
  const [text, setText] = useState(value?.label || '')
  const [open, setOpen] = useState(false)
  const [results, setResults] = useState<Suggestion[]>([])
  const [active, setActive] = useState(-1)
  const skipFetch = useRef(true)

  // Follow outside changes (discard, save)
  const textRef = useRef(text)
  textRef.current = text
  useEffect(() => {
    const next = value?.label || ''
    if (next === textRef.current.slice(0, FAVORITE_MAX)) return
    skipFetch.current = true
    setText(next)
  }, [value?.label])

  useEffect(() => {
    if (skipFetch.current) {
      skipFetch.current = false
      return
    }
    const q = text.trim()
    if (q.length < 2) {
      setResults([])
      return
    }
    const ctrl = new AbortController()
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/catalog/suggest?kind=${kind}&locale=${locale}&q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        const data = await res.json()
        setResults(Array.isArray(data.results) ? data.results : [])
        setActive(-1)
        setOpen(true)
      } catch {
        /* aborted or offline: keep typing works */
      }
    }, 220)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [text, kind, locale])

  const type = (next: string) => {
    setText(next)
    const clean = next.slice(0, FAVORITE_MAX)
    onChange(clean.trim() ? { code: null, label: clean } : undefined)
  }
  const pick = (s: Suggestion) => {
    if (s.label !== text) skipFetch.current = true
    setText(s.label)
    onChange({ code: s.code, label: s.label.slice(0, FAVORITE_MAX) })
    setOpen(false)
  }

  const showList = open && results.length > 0

  return (
    <div className={cn('relative', className)}>
      <div className="relative">
        <input
          value={text}
          maxLength={FAVORITE_MAX}
          onChange={(e) => type(e.target.value)}
          onFocus={() => results.length > 0 && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (!showList) return
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActive((a) => Math.min(results.length - 1, a + 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => Math.max(-1, a - 1))
            } else if (e.key === 'Enter' && active >= 0) {
              e.preventDefault()
              pick(results[active])
            } else if (e.key === 'Escape') setOpen(false)
          }}
          placeholder={placeholder}
          aria-label={label}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          className="h-11 w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] pl-3.5 pr-16 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-hover)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--accent-color)_45%,transparent)]"
        />
        <div className="absolute inset-y-0 right-2 flex items-center gap-1">
          {value?.code && (
            <span title={F.linked} className="flex h-7 w-7 items-center justify-center text-[var(--accent-text)]">
              <Link2 className="h-4 w-4" aria-label={F.linked} />
            </span>
          )}
          {text && (
            <button
              type="button"
              onClick={() => {
                setText('')
                setResults([])
                onChange(undefined)
              }}
              aria-label={F.clear}
              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
      {showList && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-72 overflow-y-auto rounded-xl bg-[var(--bg-tertiary)] py-1 shadow-xl ring-1 ring-[var(--border-hover)]">
          {results.map((s, i) => (
            <li
              key={s.code}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault()
                pick(s)
              }}
              className={cn('flex cursor-pointer items-baseline justify-between gap-3 px-3.5 py-2 text-sm', i === active ? 'bg-[var(--bg-secondary)]' : 'hover:bg-[var(--bg-secondary)]')}
            >
              <span className="truncate text-[var(--text-primary)]">{s.label}</span>
              {s.detail && <span className="shrink-0 text-xs text-[var(--text-muted)]">{s.detail}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
