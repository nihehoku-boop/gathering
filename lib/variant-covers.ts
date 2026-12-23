import { originalCover } from '@/lib/ltb-reissues'

/**
 * Pictures of cover variants, by Inducks issue code. Inducks calls the regular
 * edition "A" and the variants "B" onwards; the files name the variants A to E,
 * so the letters are shifted by one. Checked against the publisher's regular
 * covers: the file without a letter is always the regular edition.
 */
export const VARIANT_COVERS: Record<string, string> = {
  'de/LTB 598A': '/ltbcover/159px-LTB_598.jpeg',
  'de/LTB 598B': '/ltbcover/159px-LTB_598_Variantcover_A.jpeg',
  'de/LTB 598C': '/ltbcover/159px-LTB_598_Variantcover_B.jpeg',
  'de/LTB 598D': '/ltbcover/159px-LTB_598_Variantcover_C.jpeg',
  'de/LTB 598E': '/ltbcover/157px-LTB_598_Variantcover_D.jpeg',
  'de/LTB 598F': '/ltbcover/156px-LTB_598_Variantcover_E.jpeg',
  'de/LTB 599A': '/ltbcover/158px-LTB_599.jpg',
  'de/LTB 599B': '/ltbcover/160px-LTB-599-Variantcover_(A).png',
  'de/LTB 599C': '/ltbcover/160px-LTB-599-Variantcover_(B).png',
  'de/LTB 599D': '/ltbcover/160px-LTB-599-Variantcover_(C).png',
  'de/LTB 599E': '/ltbcover/159px-LTB-599-Variantcover_(D).png',
  'de/LTB 599F': '/ltbcover/160px-LTB-599-Variantcover_(E).png',
  'de/LTB 600A': '/ltbcover/158px-LTB_600.jpg',
  'de/LTB 600B': '/ltbcover/159px-LTB-600-Variantcover_(A).png',
  'de/LTB 600C': '/ltbcover/160px-LTB-600-Variantcover_(B).png',
  'de/LTB 600D': '/ltbcover/160px-LTB-600-Variantcover_(C).png',
  'de/LTB 600E': '/ltbcover/160px-LTB-600-Variantcover_(D).png',
  'de/LTB 600F': '/ltbcover/159px-LTB-600-Variantcover_(E).png',
  'de/LTB 601A': '/ltbcover/158px-LTB_601.jpg',
  'de/LTB 601B': '/ltbcover/160px-LTB-601-Variantcover_(A).png',
  'de/LTB 601C': '/ltbcover/160px-LTB-601-Variantcover_(B).png',
  'de/LTB 601D': '/ltbcover/160px-LTB-601-Variantcover_(C).png',
  'de/LTB 601E': '/ltbcover/160px-LTB-601-Variantcover_(D).png',
  'de/LTB 601F': '/ltbcover/160px-LTB-601-Variantcover_(E).png',
  'de/LTB 602A': '/ltbcover/158px-LTB_602.jpg',
  'de/LTB 602B': '/ltbcover/159px-LTB-602-Variantcover_(A).png',
  'de/LTB 602C': '/ltbcover/160px-LTB-602-Variantcover_(B).png',
  'de/LTB 602D': '/ltbcover/160px-LTB-602-Variantcover_(C).png',
  'de/LTB 602E': '/ltbcover/160px-LTB-602-Variantcover_(D).png',
  'de/LTB 602F': '/ltbcover/160px-LTB-602-Variantcover_(E).png',
  'de/LTB 603A': '/ltbcover/158px-LTB_603.jpg',
  'de/LTB 603B': '/ltbcover/160px-LTB-603-Variantcover_(A).png',
  'de/LTB 603C': '/ltbcover/160px-LTB-603-Variantcover_(B).png',
  'de/LTB 603D': '/ltbcover/160px-LTB-603-Variantcover_(C).png',
  'de/LTB 603E': '/ltbcover/159px-LTB-603-Variantcover_(D).png',
  'de/LTB 603F': '/ltbcover/159px-LTB-603-Variantcover_(E).png',
  'de/LTB 604A': '/ltbcover/160px-LTB_604.png',
  'de/LTB 604B': '/ltbcover/160px-LTB-604-Variantcover_(A).png',
  'de/LTB 604C': '/ltbcover/160px-LTB-604-Variantcover_(B).png',
  'de/LTB 604D': '/ltbcover/160px-LTB-604-Variantcover_(C).png',
  'de/LTB 604E': '/ltbcover/160px-LTB-604-Variantcover_(D).png',
  'de/LTB 604F': '/ltbcover/160px-LTB-604-Variantcover_(E).png',
  'de/LTB 455A': '/ltbcover/159px-LTB_455.jpg',
  'de/LTB 455B': '/ltbcover/158px-LTB_455_gold.jpg',
  'de/LTB 459A': '/ltbcover/160px-LTB_459_rot.jpg',
  'de/LTB 459B': '/ltbcover/159px-LTB_459_blau.jpg',
  'de/LTB 459C': '/ltbcover/159px-LTB_459_grün.jpg',
}

/** The cover the user picked for an item: a variant from the map above, or a reissue whose picture was saved with the choice */
export function chosenCoverOf(fields: { coverVariant?: unknown; coverVariantImage?: unknown } | null | undefined): string | null {
  if (!fields) return null
  const code = typeof fields.coverVariant === 'string' ? fields.coverVariant : null
  if (!code) return null
  return variantCover(code) ?? (typeof fields.coverVariantImage === 'string' ? fields.coverVariantImage : null)
}

/** The title that goes with the cover the user picked, where it differs from the list's: the LTB reissues have their own */
export function chosenTitleOf(fields: { coverVariantTitle?: unknown } | null | undefined): string | null {
  const t = fields?.coverVariantTitle
  return typeof t === 'string' && t.trim() ? t : null
}

/** The picture for one variant of a comic, if we have it */
export function variantCover(code: string | null | undefined): string | null {
  return (code && VARIANT_COVERS[code]) || originalCover(code)
}
