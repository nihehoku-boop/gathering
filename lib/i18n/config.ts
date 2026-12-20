export const LOCALES = ['de', 'en'] as const
export type Locale = (typeof LOCALES)[number]
export const DEFAULT_LOCALE: Locale = 'de'
export const LOCALE_COOKIE = 'locale'

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value)
}

/** Picks de or en from an Accept-Language header; German unless English comes first */
export function localeFromAcceptLanguage(header: string | null | undefined): Locale {
  if (!header) return DEFAULT_LOCALE
  for (const part of header.split(',')) {
    const lang = part.trim().slice(0, 2).toLowerCase()
    if (lang === 'de') return 'de'
    if (lang === 'en') return 'en'
  }
  return DEFAULT_LOCALE
}
