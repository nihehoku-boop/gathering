import Link from 'next/link'

/** A small box of linked names with counts: series, partners, characters */
export default function ProfileChips({ title, items, locale }: { title: string; items: { key: string; href: string; label: string; n: number }[]; locale: string }) {
  if (!items.length) return null
  return (
    <section className="rounded-2xl bg-[var(--bg-secondary)] p-4">
      <h2 className="mb-3 text-sm font-semibold text-[var(--text-muted)]">{title}</h2>
      <ul className="space-y-1.5">
        {items.map((i) => (
          <li key={i.key} className="flex items-baseline justify-between gap-3 text-sm">
            <Link href={i.href} className="min-w-0 truncate text-[var(--text-primary)] hover:underline">
              {i.label}
            </Link>
            <span className="shrink-0 tabular-nums text-[var(--text-muted)]">{i.n.toLocaleString(locale)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
