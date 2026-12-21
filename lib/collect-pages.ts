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
    title: 'Lustiges Taschenbuch Sammlung verwalten: alle LTB-Bände',
    description:
      'Jedes Lustige Taschenbuch von Nr. 1 bis zum neuesten Band, mit Cover. Hak ab, was du hast, sieh, was fehlt, und erfahr, wenn ein neuer Band erscheint.',
    heading: 'Deine Lustiges-Taschenbuch-Sammlung',
    subheading: 'Jeder Band der Hauptreihe, mit Cover, zum Abhaken',
    body: [
      'Mit einem Klick hast du die ganze Hauptreihe im Regal, vom ersten bis zum neuesten Band. Hak ab, was du besitzt, und dein Fortschritt ist auf einen Blick zu sehen.',
      'Neue Bände kommen von selbst dazu, sobald sie erscheinen, und die Glocke sagt dir Bescheid. Notizen, Zustand und Auflage helfen dir, bei jedem Exemplar den Überblick zu behalten.',
    ],
    keywords: 'Lustiges Taschenbuch Sammlung, LTB Liste, LTB Checkliste, Lustiges Taschenbuch alle Bände, LTB sammeln',
  },
  {
    slug: 'ltb-sonderreihen',
    label: 'LTB-Sonderreihen',
    title: 'LTB-Sonderreihen: Enten-Edition, Spezial, Premium und mehr',
    description:
      'Enten-Edition, Spezial, Premium, Ultimate Phantomias und über 40 weitere LTB-Reihen als fertige Checklisten mit Cover.',
    heading: 'Alle LTB-Reihen an einem Ort',
    subheading: 'Enten-Edition, Spezial, Premium, Ultimate Phantomias und viele mehr',
    body: [
      'Neben der Hauptreihe gibt es Dutzende LTB-Reihen und Sonderbände. Bei Colletro findest du sie als fertige Listen mit jedem Band und seinem Cover.',
      'Wähl die Reihen, die du sammelst, und dein Regal füllt sich. Kündigt der Verlag einen neuen Band an, landet er von selbst in deiner Liste.',
    ],
    keywords: 'LTB Enten-Edition Liste, LTB Spezial, LTB Premium, Ultimate Phantomias, LTB Sonderreihen',
  },
  {
    slug: 'disney-comics',
    label: 'Disney-Comics',
    title: 'Disney-Comics sammeln: Donald Duck, Micky Maus und mehr',
    description:
      'Verwalte deine Disney-Comics: Lustiges Taschenbuch, Hefte und Sonderausgaben. Cover, Fortschritt, Wunschliste und Neuerscheinungen an einem Ort.',
    heading: 'Ein Zuhause für deine Disney-Comics',
    subheading: 'Donald Duck, Micky Maus und ganz Entenhausen in einem Regal',
    body: [
      'Colletro ist für Sammler von Disney-Comics gemacht. Starte mit einer fertigen Liste oder leg deine eigene an, sieh jedes Cover und hak ab, was du hast.',
      'Führ eine Wunschliste für die Bände, die du suchst, teil dein Regal per Link und sieh in deiner Statistik, wie deine Sammlung wächst.',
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
