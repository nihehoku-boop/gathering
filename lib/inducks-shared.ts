/** Inducks bits that are safe to use in the browser */
export const INDUCKS_CREDIT = 'The data presented here is based on information from the freely available Inducks database.'
export const INDUCKS_URL = 'https://inducks.org'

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
