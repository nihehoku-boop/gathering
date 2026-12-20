/**
 * Real numbers and covers for the start page. Cached for a day, and the
 * queries run one after another so a visit never takes more than one pooled
 * database connection.
 */
import { unstable_cache } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { codeToSlug } from '@/lib/inducks-shared'
import { issueContents } from '@/lib/inducks-queries'

export type LandingCover = { image: string; title: string; href: string }
export type LandingSeries = { slug: string; title: string; issueCount: number; cover: string | null }
export type LandingName = { code: string; name: string; nameDe?: string | null; storyCount: number }
export type LandingData = {
  covers: LandingCover[]
  /** Ten LTB volumes in a row, for the try-it-yourself shelf */
  shelf: { image: string; number: number }[]
  /** Many covers for the drifting background of the sign-in pages */
  backdrop: string[]
  /** What is inside one volume, straight from Inducks */
  sample: { number: number; cover: string | null; storyCount: number; stories: { title: string; pages: number | null; people: { code: string; name: string }[] }[] } | null
  series: LandingSeries[]
  people: LandingName[]
  characters: LandingName[]
  totals: { series: number; issues: number; stories: number; people: number }
}

const SERIES = ['de/LTB', 'de/MM', 'de/DDCO', 'de/TGDD', 'de/LTBE', 'de/LTBSP', 'de/EEDCB', 'de/LTBYC']
// How many of the newest covers each series puts on the cover wall
const WALL: [string, number][] = [
  ['de/LTB', 14],
  ['de/MM', 10],
  ['de/LTBSP', 6],
  ['de/DDCO', 6],
  ['de/LTBE', 6],
  ['de/TGDD', 4],
  ['de/EEDCB', 4],
]
const PEOPLE = ['CB', 'DR', 'RSc', 'GCa', 'FG']
const CHARACTERS = ['DD', 'US', 'MM', 'HDL', 'GO', 'GY']

async function load(): Promise<LandingData> {
  const lists = (await prisma.recommendedCollection.findMany({
    where: { inducksCode: { in: SERIES } },
    orderBy: { createdAt: 'asc' },
    select: { id: true, inducksCode: true, coverImage: true },
  })) as { id: string; inducksCode: string; coverImage: string | null }[]
  const listFor = new Map<string, (typeof lists)[number]>()
  for (const l of lists) if (!listFor.has(l.inducksCode)) listFor.set(l.inducksCode, l)

  const pubs = (await prisma.inducksPublication.findMany({
    where: { code: { in: SERIES } },
    select: { code: true, title: true, issueCount: true },
  })) as { code: string; title: string; issueCount: number }[]
  const series: LandingSeries[] = []
  for (const code of SERIES) {
    const pub = pubs.find((p) => p.code === code)
    if (!pub) continue
    const list = listFor.get(code)
    // The newest cover; the list's own picture is often only a logo
    const newest = list
      ? ((await prisma.recommendedItem.findFirst({
          where: { recommendedCollectionId: list.id, image: { not: null } },
          orderBy: { number: 'desc' },
          select: { image: true },
        })) as { image: string } | null)
      : null
    series.push({ slug: codeToSlug(code), title: pub.title, issueCount: pub.issueCount, cover: newest?.image ?? list?.coverImage ?? null })
  }

  const covers: LandingCover[] = []
  for (const [code, take] of WALL) {
    const list = listFor.get(code)
    if (!list) continue
    const items = (await prisma.recommendedItem.findMany({
      where: { recommendedCollectionId: list.id, image: { not: null } },
      orderBy: { number: 'desc' },
      take,
      select: { image: true, name: true },
    })) as { image: string; name: string }[]
    for (const item of items) covers.push({ image: item.image, title: item.name, href: `/series/${codeToSlug(code)}` })
  }
  // Ten LTB volumes in a row, oldest first
  const ltb = listFor.get('de/LTB')
  const shelf = ltb
    ? ((await prisma.recommendedItem.findMany({
        where: { recommendedCollectionId: ltb.id, image: { not: null }, number: { not: null } },
        orderBy: { number: 'desc' },
        skip: 10,
        take: 10,
        select: { image: true, number: true },
      })) as { image: string; number: number }[]).reverse()
    : []
  // A sample volume with its stories, artists and writers
  let sample: LandingData['sample'] = null
  const SAMPLE = 600
  const sampleIssues = (await prisma.inducksIssue.findMany({ where: { publicationCode: 'de/LTB', baseNumber: String(SAMPLE) }, select: { code: true } })) as { code: string }[]
  if (sampleIssues.length) {
    const contents = (await issueContents(sampleIssues.map((i) => i.code))).filter((c) => c.story.kind === 'n')
    const cover = ltb
      ? ((await prisma.recommendedItem.findFirst({ where: { recommendedCollectionId: ltb.id, number: SAMPLE }, select: { image: true } })) as { image: string | null } | null)
      : null
    sample = {
      number: SAMPLE,
      cover: cover?.image ?? null,
      storyCount: contents.length,
      stories: contents.slice(0, 5).map((c) => ({
        title: c.title ?? c.story.title ?? c.story.originalTitle ?? '',
        pages: c.story.pages,
        people: [...new Map(c.credits.map((p) => [p.code, { code: p.code, name: p.name }])).values()].slice(0, 3),
      })),
    }
  }
  // Mix the series so neighbours differ
  covers.sort((a, b) => hash(a.image) - hash(b.image))

  const people = (await prisma.inducksPerson.findMany({ where: { code: { in: PEOPLE } }, select: { code: true, name: true, storyCount: true } })) as LandingName[]
  const characters = (await prisma.inducksCharacter.findMany({ where: { code: { in: CHARACTERS } }, select: { code: true, name: true, nameDe: true, storyCount: true } })) as LandingName[]
  const order = (codes: string[]) => (a: LandingName, b: LandingName) => codes.indexOf(a.code) - codes.indexOf(b.code)

  const seriesCount = await prisma.inducksPublication.count({ where: { issueCount: { gt: 0 } } })
  const issueSum = await prisma.inducksPublication.aggregate({ _sum: { issueCount: true } })
  const stories = await prisma.inducksStory.count()
  const peopleCount = await prisma.inducksPerson.count()

  return {
    covers,
    shelf,
    backdrop: covers.map((c) => c.image),
    sample,
    series,
    people: people.sort(order(PEOPLE)),
    characters: characters.sort(order(CHARACTERS)),
    totals: { series: seriesCount, issues: issueSum._sum.issueCount ?? 0, stories, people: peopleCount },
  }
}

function hash(s: string) {
  let h = 7
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return h
}

export const landingData = unstable_cache(load, ['landing-data-v4'], { revalidate: 86400, tags: ['inducks'] })
