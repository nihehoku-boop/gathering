'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

export type ActionEntry =
  | {
      label: string
      icon?: React.ComponentType<{ className?: string }>
      onClick: () => void
      danger?: boolean
      hint?: string
    }
  | 'divider'

/**
 * A button that opens a small menu of actions. Closes on Escape, on a click
 * outside and after an action; arrow keys move between the entries.
 */
export default function ActionMenu({
  entries,
  label,
  triggerClassName,
  children,
  align = 'right',
  menuClassName = 'w-60',
}: {
  entries: ActionEntry[]
  /** Accessible name of the trigger */
  label: string
  triggerClassName: string
  /** Contents of the trigger button */
  children: React.ReactNode
  align?: 'left' | 'right'
  menuClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const menuRef = useRef<HTMLDivElement>(null)
  const [shift, setShift] = useState(0)

  // Keep the open menu on screen: on a phone a right-aligned menu under a
  // button near the left edge would otherwise open past the edge.
  useLayoutEffect(() => {
    if (!open) {
      setShift(0)
      return
    }
    const r = menuRef.current?.getBoundingClientRect()
    if (!r) return
    const pad = 8
    if (r.left < pad) setShift(pad - r.left)
    else if (r.right > window.innerWidth - pad) setShift(window.innerWidth - pad - r.right)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    wrapRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus()
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const onMenuKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const all = Array.from(wrapRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])
    const at = all.indexOf(document.activeElement as HTMLButtonElement)
    const next = e.key === 'ArrowDown' ? (at + 1) % all.length : (at - 1 + all.length) % all.length
    all[next]?.focus()
  }

  return (
    <div ref={wrapRef} className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((o) => !o)}
        className={triggerClassName}
      >
        {children}
      </button>
      {open && (
        <div
          id={menuId}
          ref={menuRef}
          style={shift ? { transform: `translateX(${shift}px)` } : undefined}
          role="menu"
          onKeyDown={onMenuKey}
          className={`absolute top-full z-30 mt-2 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-[var(--cv-line,var(--border-color))] bg-[var(--cv-panel,var(--bg-secondary))] py-1 shadow-xl ${
            align === 'right' ? 'right-0' : 'left-0'
          } ${menuClassName}`}
        >
          {entries.map((entry, i) =>
            entry === 'divider' ? (
              <div key={`d${i}`} role="separator" className="my-1 h-px bg-[var(--cv-line,var(--border-color))]" />
            ) : (
              <button
                key={entry.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  entry.onClick()
                }}
                className={`flex min-h-[44px] w-full items-center gap-3 px-4 py-2 text-left text-sm outline-none hover:bg-[var(--cv-raised,var(--bg-tertiary))] focus-visible:bg-[var(--cv-raised,var(--bg-tertiary))] ${
                  entry.danger ? 'text-[#E5484D]' : 'text-[var(--cv-ink,var(--text-primary))]'
                }`}
              >
                {entry.icon && <entry.icon className="h-4 w-4 shrink-0 opacity-80" />}
                <span className="min-w-0 flex-1">
                  <span className="block">{entry.label}</span>
                  {entry.hint && <span className="block text-xs text-[var(--cv-muted,var(--text-secondary))]">{entry.hint}</span>}
                </span>
              </button>
            )
          )}
        </div>
      )}
    </div>
  )
}
