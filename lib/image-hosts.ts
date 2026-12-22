/** Images that Next.js should not optimise: local LTB files, linked Comic Vine covers and a few card APIs. */
export function skipOptimization(src: string) {
  const s = src.toLowerCase()
  return s.startsWith('/ltbcover/') || s.includes('localhost') || s.includes('tcgdx') || s.includes('comicvine') || s.includes('tcgdex') || s.includes('ygoprodeck')
}

type ComicVineSize = 'scale_avatar' | 'scale_small' | 'scale_medium'

/**
 * Comic Vine serves every cover in several sizes under /a/uploads/<size>/. We link to them
 * (never copy or proxy), so pick the size that fits instead of loading the large one.
 * scale_avatar is about 100 × 160 px, scale_small about 410 × 640, scale_medium about 630 × 960.
 */
export function comicVineSize(src: string, size: ComicVineSize): string {
  return src.replace(/(comicvine\.gamespot\.com\/a\/uploads\/)[a-z_]+\//, `$1${size}/`)
}
