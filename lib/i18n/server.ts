import { cookies, headers } from 'next/headers'
import { isLocale, localeFromAcceptLanguage, LOCALE_COOKIE, type Locale } from './config'
import { getMessages, translate } from './messages'

/** The visitor's language: their choice from the switch, else their browser's */
export async function getLocale(): Promise<Locale> {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value
  if (isLocale(chosen)) return chosen
  return localeFromAcceptLanguage((await headers()).get('accept-language'))
}

/** t() for server components */
export async function getT() {
  const locale = await getLocale()
  const messages = getMessages(locale)
  return { locale, t: (key: string, vars?: Record<string, string | number>) => translate(messages, key, vars) }
}
