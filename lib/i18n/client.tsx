'use client'

import { createContext, useCallback, useContext, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { LOCALE_COOKIE, type Locale } from './config'
import { getMessages, translate, type Messages } from './messages'

type I18n = {
  locale: Locale
  messages: Messages
  t: (key: string, vars?: Record<string, string | number>) => string
  setLocale: (locale: Locale) => void
}

const I18nContext = createContext<I18n | null>(null)

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const router = useRouter()
  const messages = getMessages(locale)
  const setLocale = useCallback(
    (next: Locale) => {
      document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`
      document.documentElement.lang = next
      router.refresh()
    },
    [router]
  )
  const value = useMemo<I18n>(
    () => ({ locale, messages, t: (key, vars) => translate(messages, key, vars), setLocale }),
    [locale, messages, setLocale]
  )
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n needs an I18nProvider')
  return ctx
}
