import { INDUCKS_CREDIT, INDUCKS_URL } from '@/lib/inducks-shared'

/** The credit the Inducks licence asks for, wherever Inducks data is shown */
export default function InducksCredit({ className = '' }: { className?: string }) {
  return (
    <p className={`text-xs text-[var(--text-muted)] ${className}`}>
      {INDUCKS_CREDIT}{' '}
      <a href={INDUCKS_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[var(--text-primary)]">
        inducks.org
      </a>
    </p>
  )
}
