import Link from 'next/link'

/** Searchable list of people or characters; the search is a plain GET form */
export default function NameDirectory({
  items,
  hrefOf,
  countLabel,
  query,
  searchLabel,
  emptyLabel,
  locale,
}: {
  items: { code: string; name: string; storyCount: number; sub?: string | null }[]
  hrefOf: (code: string) => string
  countLabel: string
  query: string
  searchLabel: string
  emptyLabel: string
  locale: string
}) {
  return (
    <div>
      <form method="get" className="mb-6" role="search">
        <label className="flex h-10 w-full items-center gap-2 rounded-full bg-[var(--bg-secondary)] px-4 text-sm focus-within:ring-2 focus-within:ring-[var(--border-hover)] sm:w-[320px]">
          <span className="sr-only">{searchLabel}</span>
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder={searchLabel}
            className="min-w-0 flex-1 bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
        </label>
      </form>
      {items.length === 0 ? (
        <p className="text-[var(--text-secondary)]">{emptyLabel}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <li key={item.code}>
              <Link href={hrefOf(item.code)} className="flex items-center justify-between gap-3 rounded-xl bg-[var(--bg-secondary)] px-4 py-3 hover:bg-[var(--bg-tertiary)]">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-[var(--text-primary)]">{item.name}</span>
                  {/* Always two lines, so every tile has the same height */}
                  <span className="block truncate text-xs text-[var(--text-muted)]">{item.sub || '\u00a0'}</span>
                </span>
                <span className="shrink-0 text-sm tabular-nums text-[var(--text-secondary)]">{countLabel.replace('{n}', item.storyCount.toLocaleString(locale))}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
