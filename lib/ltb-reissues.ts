/**
 * The Lustiges Taschenbuch reissues of 1997 to 2008 (Inducks de/LTBN) hold
 * the same stories as the LTB volume with the same number, under a new title
 * and cover. Collectors count them as that volume, so they show up as one
 * more cover of it. Checked against Inducks on 2026-12-22: the stories match
 * for 1 to 229, 236 and 239; the other numbers of the reissue series hold
 * different stories and stay apart. For the numbers in SAME_PICTURE our LTB
 * list already shows the reissue cover (compared picture by picture on
 * 2026-12-22), so a second entry would only repeat it.
 */
export const REISSUE_PUB = 'de/LTBN'
export const REISSUED_PUB = 'de/LTB'

const SAME_PICTURE = new Set<number>([2, 4, 6, 9, 10, 65, 87, 88, 90, 96, 111, 112, 113, 117, 118, 130, 148, 161, 165, 177, 178, 185, 188, 190, 192, 193, 194, 195, 196, 197, 198, 199, 202, 204, 206, 207])
const MATCHING = new Set<number>([...Array.from({ length: 229 }, (_, i) => i + 1), 236, 239].filter((n) => !SAME_PICTURE.has(n)))

/** Inducks pads the number to four places: "de/LTBN  12" */
const codeFor = (n: number) => `${REISSUE_PUB}${String(n).padStart(4, ' ')}`

/** The reissue of an issue of the original series, if there is one */
export function reissueCode(publicationCode: string, base: string): string | null {
  if (publicationCode !== REISSUED_PUB || !/^\d+$/.test(base)) return null
  const n = Number(base)
  return MATCHING.has(n) ? codeFor(n) : null
}

export function isReissueCode(code: string | null | undefined): boolean {
  return !!code && code.startsWith(`${REISSUE_PUB} `)
}
