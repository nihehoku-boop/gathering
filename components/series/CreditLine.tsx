'use client'

import Link from 'next/link'
import { useI18n } from '@/lib/i18n/client'
import { personHref, ROLE_ORDER, type Role } from '@/lib/inducks-shared'

type Credit = { code: string; name: string; role: Role }

/** "Text: Carl Barks, Zeichnungen: Carl Barks" with links; one person in several roles is grouped */
export default function CreditLine({ credits, className = '' }: { credits: Credit[]; className?: string }) {
  const { messages } = useI18n()
  if (!credits.length) return null
  const byRole = ROLE_ORDER.map((role) => ({ role, people: credits.filter((c) => c.role === role) })).filter((g) => g.people.length)
  return (
    <span className={`mt-0.5 block text-xs text-[var(--text-secondary)] ${className}`}>
      {byRole.map((g, gi) => (
        <span key={g.role}>
          {gi > 0 && ', '}
          <span className="text-[var(--text-muted)]">{messages.stories.roles[g.role]}: </span>
          {g.people.map((p, pi) => (
            <span key={p.code}>
              {pi > 0 && ' & '}
              <Link href={personHref(p.code)} className="hover:text-[var(--text-primary)] hover:underline">
                {p.name}
              </Link>
            </span>
          ))}
        </span>
      ))}
    </span>
  )
}
