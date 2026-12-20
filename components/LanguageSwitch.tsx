'use client'

import { useI18n } from '@/lib/i18n/client'
import { LOCALES } from '@/lib/i18n/config'

/** DE | EN toggle. Stores the choice in a cookie and re-renders the page. */
export default function LanguageSwitch({ className = '' }: { className?: string }) {
  const { locale, setLocale, t } = useI18n()
  return (
    <div role="group" aria-label={t('language.label')} className={`inline-flex rounded-full bg-[var(--bg-tertiary)] p-0.5 ${className}`}>
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={locale === l}
          title={t(`language.${l}`)}
          onClick={() => locale !== l && setLocale(l)}
          className={`h-8 min-w-[38px] rounded-full px-2 text-xs font-bold uppercase tracking-wide transition-colors ${
            locale === l ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  )
}
