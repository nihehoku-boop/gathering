/** Inducks bits that are safe to use in the browser */
export const INDUCKS_CREDIT = 'The data presented here is based on information from the freely available Inducks database.'
export const INDUCKS_URL = 'https://inducks.org'

/** "de/LTB" <-> "de-LTB" for URLs */
export const codeToSlug = (code: string) => code.replace('/', '-')
export const slugToCode = (slug: string) => slug.replace('-', '/')
