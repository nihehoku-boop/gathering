import { prisma } from '@/lib/prisma'
import type { Role } from '@/lib/inducks-shared'

export type Credit = { code: string; name: string; role: Role }

/** Credits of several stories, writer and plot before art and ink */
export async function creditsFor(storyCodes: string[]): Promise<Map<string, Credit[]>> {
  const rows = (await prisma.inducksCredit.findMany({ where: { storyCode: { in: storyCodes } } })) as { storyCode: string; personCode: string; role: string }[]
  const people = (await prisma.inducksPerson.findMany({
    where: { code: { in: [...new Set(rows.map((r) => r.personCode))] } },
    select: { code: true, name: true },
  })) as { code: string; name: string }[]
  const nameOf = new Map(people.map((p) => [p.code, p.name]))
  const order = { w: 0, p: 1, a: 2, i: 3 } as Record<string, number>
  const out = new Map<string, Credit[]>()
  for (const r of rows.sort((a, b) => order[a.role] - order[b.role])) {
    const list = out.get(r.storyCode) ?? []
    list.push({ code: r.personCode, name: nameOf.get(r.personCode) ?? r.personCode, role: r.role as Role })
    out.set(r.storyCode, list)
  }
  return out
}

export type IssueContent = {
  entry: string
  position: string
  title: string | null
  story: { code: string; kind: string; title: string | null; originalTitle: string | null; pages: number | null }
  credits: Credit[]
}

/** What is inside one issue, in printed order */
export async function issueContents(issueCodes: string[]): Promise<IssueContent[]> {
  const entries = (await prisma.inducksEntry.findMany({ where: { issueCode: { in: issueCodes } } })) as { code: string; issueCode: string; storyCode: string; position: string; title: string | null }[]
  if (!entries.length) return []
  // Content is stored for one variant only; take that one
  const issueCode = entries[0].issueCode
  const own = entries.filter((e) => e.issueCode === issueCode)
  const stories = (await prisma.inducksStory.findMany({ where: { code: { in: own.map((e) => e.storyCode) } } })) as { code: string; kind: string; title: string | null; originalTitle: string | null; pages: number | null }[]
  const storyOf = new Map(stories.map((s) => [s.code, s]))
  const credits = await creditsFor(stories.map((s) => s.code))
  return own
    .filter((e) => storyOf.has(e.storyCode))
    .sort((a, b) => a.position.localeCompare(b.position, 'en', { numeric: true }))
    .map((e) => {
      const s = storyOf.get(e.storyCode)!
      return {
        entry: e.code,
        position: e.position,
        title: e.title,
        story: { code: s.code, kind: s.kind, title: s.title, originalTitle: s.originalTitle, pages: s.pages },
        credits: credits.get(s.code) ?? [],
      }
    })
}

type StoryRecord = { code: string; kind: string; title: string | null; originalTitle: string | null; firstDate: string | null; pages: number | null; germanCount: number }

/** Stories with credits attached, most printed first */
export async function storiesWithCredits(codes: string[], limit: number) {
  const stories = (await prisma.inducksStory.findMany({
    where: { code: { in: codes } },
    orderBy: [{ germanCount: 'desc' }, { firstDate: 'asc' }],
    take: limit,
  })) as StoryRecord[]
  const credits = await creditsFor(stories.map((s) => s.code))
  return stories.map((s) => ({ ...s, credits: credits.get(s.code) ?? [] }))
}

/** "it" -> "Italien" */
export function countryName(code: string | null, locale: string) {
  if (!code) return null
  try {
    return new Intl.DisplayNames([locale], { type: 'region' }).of(code.toUpperCase()) ?? code
  } catch {
    return code
  }
}

type ItemRef = {
  number: number | null
  customFields: string
  sourceItemId: string | null
  collection: { recommendedCollectionId: string | null }
}

/** Which Inducks issue a collection item stands for */
export async function issueForItem(item: ItemRef): Promise<{ publicationCode: string; base: string } | null> {
  // 1. Lists made from Inducks write "de/LTB 598" into the item
  try {
    const fields = JSON.parse(item.customFields || '{}') as { inducks?: string }
    const m = fields.inducks?.match(/^([a-z]+\/[A-Za-z0-9]+) (.+)$/)
    if (m) return { publicationCode: m[1], base: m[2] }
  } catch {
    // not JSON: fall through
  }
  // 2. Our ready-made lists know their Inducks series; the volume number is the issue number
  let listId = item.collection.recommendedCollectionId
  let number = item.number
  if (item.sourceItemId) {
    const source = await prisma.recommendedItem.findUnique({ where: { id: item.sourceItemId }, select: { recommendedCollectionId: true, number: true } })
    if (source) {
      listId = source.recommendedCollectionId
      number = source.number ?? number
    }
  }
  if (!listId || number === null) return null
  const list = await prisma.recommendedCollection.findUnique({ where: { id: listId }, select: { inducksCode: true } })
  if (!list?.inducksCode) return null
  return { publicationCode: list.inducksCode, base: String(number) }
}
