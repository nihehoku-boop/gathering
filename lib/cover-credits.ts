/**
 * Where the covers of a series come from, shown on its series page. Egmont
 * Ehapa Media holds the rights; the sites named supplied the pictures.
 *
 * Micky Maus: the owner of colletro.com said on 2026-12-20 that we may use the
 * covers from coverbrowser.com as long as we name the site and Egmont Ehapa as
 * the rights holder. The newest issues come from the publisher's own shop.
 * On 2026-12-22 the same was agreed for the LTB reissues (de/LTBN).
 */
export type CoverCredit = { sources: { name: string; url: string }[] }

const COMIC_VINE = { name: 'Comic Vine', url: 'https://comicvine.gamespot.com' }

export const COVER_CREDITS: Record<string, CoverCredit> = {
  'de/MM': {
    sources: [
      COMIC_VINE,
      { name: 'coverbrowser.com', url: 'https://www.coverbrowser.com/covers/micky-maus' },
      { name: 'egmont-shop.de', url: 'https://www.egmont-shop.de/magazine/micky-maus/' },
    ],
  },
  'de/LTBN': { sources: [{ name: 'coverbrowser.com', url: 'https://www.coverbrowser.com/covers/lustiges-taschenbuch-neuauflage' }] },
  'de/LTB': { sources: [{ name: 'lustiges-taschenbuch.de', url: 'https://www.lustiges-taschenbuch.de' }, { name: 'coverbrowser.com', url: 'https://www.coverbrowser.com/covers/lustiges-taschenbuch-neuauflage' }] },
  // Linked from Comic Vine only
  ...Object.fromEntries(['AT', 'DDCO', 'EEDCB', 'FFM', 'HOF', 'PK', 'MMC', 'TGDD', 'UFF'].map((c) => [`de/${c}`, { sources: [COMIC_VINE] }])),
}

export const RIGHTS_HOLDER = 'Egmont Ehapa Media'
