'use client'

import { Search } from 'lucide-react'

/** Search field, filter and sort dropdowns shared by the admin tables */
export function AdminToolbar({
  search,
  onSearch,
  placeholder,
  selects,
}: {
  search: string
  onSearch: (value: string) => void
  placeholder: string
  selects: { label: string; value: string; onChange: (value: string) => void; options: [string, string][] }[]
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <label className="relative flex-1">
        <span className="sr-only">{placeholder}</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={placeholder}
          className="h-10 w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent-color)] focus:outline-none"
        />
      </label>
      {selects.map((s) => (
        <label key={s.label} className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
          <span className="shrink-0">{s.label}</span>
          <select
            value={s.value}
            onChange={(e) => s.onChange(e.target.value)}
            className="h-10 min-w-0 flex-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent-color)] focus:outline-none sm:flex-none"
          >
            {s.options.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  )
}

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
