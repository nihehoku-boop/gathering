/** Images that Next.js should not optimise: local LTB files, linked Comic Vine covers and a few card APIs. */
export function skipOptimization(src: string) {
  const s = src.toLowerCase()
  return s.startsWith('/ltbcover/') || s.includes('localhost') || s.includes('tcgdx') || s.includes('comicvine') || s.includes('tcgdex') || s.includes('ygoprodeck')
}
