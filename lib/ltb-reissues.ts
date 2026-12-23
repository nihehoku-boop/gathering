/**
 * The Lustiges Taschenbuch reissues of 1997 to 2008 (Inducks de/LTBN) hold
 * the same stories as the LTB volume with the same number, under a new title
 * and cover. Collectors count them as that volume, so they show up as one
 * more cover of it. Checked against Inducks on 2026-12-22: the stories match
 * for 1 to 229, 236 and 239; the other numbers of the reissue series hold
 * different stories and stay apart. For the numbers in SAME_PICTURE our LTB
 * list already shows the reissue cover (compared picture by picture on
 * 2026-12-22), so they only get a second entry where we have the original
 * cover (ORIGINAL_COVERS).
 */
export const REISSUE_PUB = 'de/LTBN'
export const REISSUED_PUB = 'de/LTB'

const SAME_PICTURE = new Set<number>([2, 4, 6, 9, 10, 65, 87, 88, 90, 96, 111, 112, 113, 117, 118, 130, 148, 161, 165, 177, 178, 185, 188, 190, 192, 193, 194, 195, 196, 197, 198, 199, 202, 204, 206, 207])

/**
 * The original 1967 to 1997 covers of the volumes in SAME_PICTURE, from our
 * own cover files (compared picture by picture with the list on 2026-12-23).
 * With these the volume gets both covers to pick from: the original as the
 * regular edition and the list's picture as the reissue. 197 has none yet.
 */
export const ORIGINAL_COVERS: Record<number, string> = {
  2: '/ltbcover/157px-Lutabu002.jpg',
  4: '/ltbcover/157px-Lutabu004.jpg',
  6: '/ltbcover/158px-Lutabu006.jpg',
  9: '/ltbcover/158px-Lutabu009.jpg',
  10: '/ltbcover/158px-Lutabu010.jpg',
  65: '/ltbcover/158px-LTB65.jpg',
  87: '/ltbcover/158px-LTB_87.jpeg',
  88: '/ltbcover/158px-LTB_88.jpeg',
  90: '/ltbcover/158px-LTB_90.jpeg',
  96: '/ltbcover/159px-LTB_96.jpeg',
  111: '/ltbcover/157px-LTB111.jpg',
  112: '/ltbcover/158px-LTB_112_BV.jpg',
  113: '/ltbcover/158px-LTB_113_BV.jpg',
  117: '/ltbcover/159px-Ltb117.jpg',
  118: '/ltbcover/160px-Ltb_118.jpg',
  130: '/ltbcover/157px-130.jpg',
  148: '/ltbcover/157px-LTB_148_or.jpg',
  161: '/ltbcover/157px-LTB_161_or.jpg',
  165: '/ltbcover/157px-LTB_165_or.jpg',
  177: '/ltbcover/157px-LTB_177_or.jpg',
  178: '/ltbcover/157px-LTB_178_or.jpg',
  185: '/ltbcover/158px-LTB_185.jpeg',
  188: '/ltbcover/159px-LTB_188.jpeg',
  190: '/ltbcover/160px-LTB_190.jpeg',
  192: '/ltbcover/159px-LTB_192.jpeg',
  193: '/ltbcover/159px-LTB193.jpg',
  194: '/ltbcover/159px-LTB_194_or.jpg',
  195: '/ltbcover/159px-LTB195.jpg',
  196: '/ltbcover/158px-LTB196.jpg',
  198: '/ltbcover/159px-LTB_198_Cover.jpeg',
  199: '/ltbcover/160px-LTB_199_BV.jpg',
  202: '/ltbcover/159px-202.jpg',
  204: '/ltbcover/159px-LTB204.jpg',
  206: '/ltbcover/159px-Ltb206.jpg',
  207: '/ltbcover/158px-Ltb207.jpg',
}

const MATCHING = new Set<number>([...Array.from({ length: 229 }, (_, i) => i + 1), 236, 239].filter((n) => !SAME_PICTURE.has(n) || ORIGINAL_COVERS[n]))

/** Inducks pads the number to four places: "de/LTBN  12" */
const codeFor = (n: number) => `${REISSUE_PUB}${String(n).padStart(4, ' ')}`

/** The reissue of an issue of the original series, if there is one */
export function reissueCode(publicationCode: string, base: string): string | null {
  if (publicationCode !== REISSUED_PUB || !/^\d+$/.test(base)) return null
  const n = Number(base)
  return MATCHING.has(n) ? codeFor(n) : null
}

/** The picture of the original edition, for the volumes whose list cover shows the reissue */
export function originalCover(code: string | null | undefined): string | null {
  const m = code?.match(/^de\/LTB\s+(\d+)$/)
  return m ? ORIGINAL_COVERS[Number(m[1])] ?? null : null
}

export function isReissueCode(code: string | null | undefined): boolean {
  return !!code && code.startsWith(`${REISSUE_PUB} `)
}
