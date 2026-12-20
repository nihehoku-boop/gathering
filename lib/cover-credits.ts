/**
 * Where the covers of a series come from, shown on its series page. Egmont
 * Ehapa Media holds the rights; the sites named supplied the pictures.
 *
 * Micky Maus: the owner of colletro.com said on 2026-12-20 that we may use the
 * covers from coverbrowser.com as long as we name the site and Egmont Ehapa as
 * the rights holder. The newest issues come from the publisher's own shop.
 */
export type CoverCredit = { sources: { name: string; url: string }[] }

export const COVER_CREDITS: Record<string, CoverCredit> = {
  'de/MM': {
    sources: [
      { name: 'Comic Vine', url: 'https://comicvine.gamespot.com/micky-maus/4050-32111/' },
      { name: 'coverbrowser.com', url: 'https://www.coverbrowser.com/covers/micky-maus' },
      { name: 'egmont-shop.de', url: 'https://www.egmont-shop.de/magazine/micky-maus/' },
    ],
  },
}

export const RIGHTS_HOLDER = 'Egmont Ehapa Media'
