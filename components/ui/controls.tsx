'use client'

import type { ReactNode } from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Shared button looks, so every page uses the same three kinds of button. */
export const btn = {
  primary:
    'inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[var(--accent-color)] px-5 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-color-hover)] disabled:cursor-not-allowed disabled:opacity-50',
  ghost:
    'inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[var(--border-color)] px-4 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-hover)] hover:bg-[var(--bg-secondary)] disabled:cursor-not-allowed disabled:opacity-50',
  icon:
    'inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-color)] text-[var(--text-primary)] transition-colors hover:border-[var(--border-hover)] hover:bg-[var(--bg-secondary)] disabled:cursor-not-allowed disabled:opacity-50',
  danger:
    'inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[var(--danger-color)] px-4 text-sm font-medium text-[var(--danger-color)] transition-colors hover:bg-[var(--danger-color)] hover:text-white disabled:cursor-not-allowed disabled:opacity-50',
}

export function SearchField({
  value,
  onChange,
  placeholder,
  label,
  className,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  label: string
  className?: string
}) {
  return (
    <label
      className={cn(
        'flex h-10 min-w-0 items-center gap-2 rounded-full bg-[var(--bg-secondary)] px-4 text-sm focus-within:ring-2 focus-within:ring-[var(--border-hover)]',
        className
      )}
    >
      <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
      <span className="sr-only">{label}</span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Clear search" className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
          <X className="h-4 w-4" />
        </button>
      )}
    </label>
  )
}

/** Pill group for one-of-many filters (All / On shelf / Missing and the like). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (value: T) => void
  options: Array<{ value: T; label: ReactNode }>
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full gap-1 overflow-x-auto rounded-full bg-[var(--bg-secondary)] p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'h-8 shrink-0 whitespace-nowrap rounded-full px-3.5 text-sm font-medium transition-colors',
            value === o.value
              ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  children,
  actions,
}: {
  icon?: ReactNode
  title: ReactNode
  children?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-[var(--border-hover)] px-6 py-16 text-center">
      {icon && <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--bg-secondary)] text-[var(--text-secondary)]">{icon}</div>}
      <h2 className="text-2xl font-bold tracking-[-0.02em] text-[var(--text-primary)]">{title}</h2>
      {children && <p className="mt-2 max-w-md text-[var(--text-secondary)]">{children}</p>}
      {actions && <div className="mt-6 flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  )
}

/** Grey placeholder tiles shown while a grid loads. */
export function TileSkeletons({ count = 8, className }: { count?: number; className?: string }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={cn('animate-pulse rounded-2xl bg-[var(--bg-secondary)]', className)} />
      ))}
    </>
  )
}

/** On/off switch with a real switch role, so screen readers announce its state. */
export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color-mix(in_srgb,var(--accent-color)_55%,transparent)] disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-[var(--accent-color)]' : 'bg-[var(--track-color)]'
      )}
    >
      <span
        className={cn(
          'inline-block h-5 w-5 rounded-full shadow transition-transform',
          checked ? 'translate-x-6 bg-[var(--accent-ink)]' : 'translate-x-1 bg-[var(--text-primary)]'
        )}
      />
    </button>
  )
}

/** A titled block of settings. */
export function SettingsSection({ id, title, description, children, tone }: { id: string; title: ReactNode; description?: ReactNode; children: ReactNode; tone?: 'danger' }) {
  return (
    <section id={id} className="scroll-mt-28">
      <h2 className={cn('text-xl font-extrabold tracking-[-0.02em]', tone === 'danger' ? 'text-[var(--danger-color)]' : 'text-[var(--text-primary)]')}>{title}</h2>
      {description && <p className="mt-1 text-sm text-[var(--text-secondary)]">{description}</p>}
      <div
        className={cn(
          'mt-4 divide-y divide-[var(--border-color)] overflow-hidden rounded-[22px] bg-[var(--bg-secondary)]',
          tone === 'danger' && 'ring-1 ring-[color-mix(in_srgb,var(--danger-color)_40%,transparent)]'
        )}
      >
        {children}
      </div>
    </section>
  )
}

/** One setting: name and help on the left, the control on the right (below on phones when wide). */
export function SettingRow({ title, help, children, stack }: { title: ReactNode; help?: ReactNode; children?: ReactNode; stack?: boolean }) {
  return (
    <div className={cn('flex gap-4 px-5 py-4 sm:px-6', stack ? 'flex-col' : 'flex-col sm:flex-row sm:items-center sm:justify-between')}>
      <div className="min-w-0">
        <div className="font-semibold text-[var(--text-primary)]">{title}</div>
        {help && <div className="mt-0.5 text-sm text-[var(--text-secondary)]">{help}</div>}
      </div>
      {children && <div className={cn('shrink-0', stack && 'w-full')}>{children}</div>}
    </div>
  )
}
