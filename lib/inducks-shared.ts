/** Inducks bits that are safe to use in the browser */
export const INDUCKS_CREDIT = 'The data presented here is based on information from the freely available Inducks database.'
export const INDUCKS_URL = 'https://inducks.org'

/** The matching page on inducks.org, for "more information" links */
export const inducksStoryUrl = (code: string) => `${INDUCKS_URL}/story.php?c=${encodeURIComponent(code)}`
export const inducksPersonUrl = (code: string) => `${INDUCKS_URL}/creator.php?c=${encodeURIComponent(code)}`
export const inducksCharacterUrl = (code: string) => `${INDUCKS_URL}/character.php?c=${encodeURIComponent(code)}`

/** "de/LTB" <-> "de-LTB" for URLs */
export const codeToSlug = (code: string) => code.replace('/', '-')
export const slugToCode = (slug: string) => slug.replace('-', '/')

/**
 * Cover variants carry a letter after the number: "598A", "598B", "300N".
 * Four-digit years ("2011A") are separate issues, not variants.
 */
export function splitVariant(number: string): { base: string; variant: string | null } {
  const m = number.match(/^(\d{1,4})([A-Z]{1,2})$/)
  if (!m || (m[1].length === 4 && /^(19|20)/.test(m[1]))) return { base: number, variant: null }
  return { base: m[1], variant: m[2] }
}

/** Links to story, person and character pages; Inducks codes hold spaces and slashes */
export const storyHref = (code: string) => `/stories/${encodeURIComponent(code)}`
export const personHref = (code: string) => `/people/${encodeURIComponent(code)}`
export const characterHref = (code: string) => `/characters/${encodeURIComponent(code)}`
export type Role = 'w' | 'p' | 'a' | 'i'
export const ROLE_ORDER: Role[] = ['w', 'p', 'a', 'i']

/** Character name in the reader's language, English as fallback */
export const characterName = (c: { name: string; nameDe?: string | null }, locale: string) => (locale === 'de' && c.nameDe ? c.nameDe : c.name)
