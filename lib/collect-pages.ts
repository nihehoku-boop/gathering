/**
 * Category/use-case landing pages for SEO at /collect/[slug].
 * Each entry is crawlable and targets relevant search intent.
 */

export interface CollectPageConfig {
  slug: string
  label: string // Short label for landing page chips
  title: string
  description: string
  heading: string
  subheading: string
  body: string[]
  keywords: string
}

export const COLLECT_PAGES: CollectPageConfig[] = [
  {
    slug: 'lustiges-taschenbuch',
    label: 'Lustiges Taschenbuch',
    title: 'Lustiges Taschenbuch Sammlung verwalten | Alle LTB-Bände – Colletro',
    description:
      'Every Lustiges Taschenbuch from No. 1 to the newest, with covers. Tick off what you own, see what is missing and get told when a new volume comes out.',
    heading: 'Your Lustiges Taschenbuch collection',
    subheading: 'Every volume of the main series, with covers, ready to tick off',
    body: [
      'Add the main series with one click and you have every Lustiges Taschenbuch on your shelf, from the first volume to the newest. Tick off what you own and your progress shows at a glance.',
      'New volumes are added automatically when they come out, and the bell tells you. Notes, condition and printing help you keep track of every copy.',
    ],
    keywords: 'Lustiges Taschenbuch Sammlung, LTB Liste, LTB Checkliste, Lustiges Taschenbuch alle Bände, LTB sammeln',
  },
  {
    slug: 'ltb-sonderreihen',
    label: 'LTB special series',
    title: 'LTB Sonderreihen: Enten-Edition, Spezial, Premium und mehr – Colletro',
    description:
      'Enten-Edition, Spezial, Premium, Ultimate Phantomias and over 40 other LTB series as ready-made checklists with covers.',
    heading: 'Every LTB series in one place',
    subheading: 'Enten-Edition, Spezial, Premium, Ultimate Phantomias and many more',
    body: [
      'Beyond the main series there are dozens of LTB series and one-off specials. Colletro has them as ready-made lists with every volume and its cover.',
      'Pick the series you collect and your shelf fills up. When the publisher announces a new volume, it lands in your list by itself.',
    ],
    keywords: 'LTB Enten-Edition Liste, LTB Spezial, LTB Premium, Ultimate Phantomias, LTB Sonderreihen',
  },
  {
    slug: 'disney-comics',
    label: 'Disney comics',
    title: 'Disney comics collection tracker | Donald Duck & Mickey Mouse – Colletro',
    description:
      'Catalog your Disney comics: Lustiges Taschenbuch, magazines and specials. Covers, progress, wishlist and new releases in one place.',
    heading: 'A home for your Disney comics',
    subheading: 'Donald Duck, Mickey Mouse and the whole of Duckburg, on one shelf',
    body: [
      'Colletro is made for collectors of Disney comics. Start from a ready-made list or build your own, see every cover and tick off what you own.',
      'Keep a wishlist for the volumes you are hunting, share your shelf with a link and see your collection grow in your statistics.',
    ],
    keywords: 'Disney Comics sammeln, Donald Duck Comics Sammlung, Micky Maus Comics, Disney comics collection tracker',
  },
]

const slugToConfig = new Map(COLLECT_PAGES.map((p) => [p.slug, p]))

export function getCollectPageBySlug(slug: string): CollectPageConfig | undefined {
  return slugToConfig.get(slug.toLowerCase())
}

export function getAllCollectSlugs(): string[] {
  return COLLECT_PAGES.map((p) => p.slug)
}
