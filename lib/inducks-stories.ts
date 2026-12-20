/**
 * Inducks story import: what is inside the German issues, who made it and
 * which characters appear. The source files are large (entry alone ~190 MB),
 * so they are read line by line and only German rows are kept.
 *
 * The data presented here is based on information from the freely available
 * Inducks database (inducks.org).
 */
import { createReadStream } from 'fs'
import { Readable } from 'stream'
import { createInterface } from 'readline'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { splitVariant } from '@/lib/inducks-shared'
import { creditsFor } from '@/lib/inducks-queries'

const ISV = 'https://inducks.org/inducks/isv/'
const USER_AGENT = 'colletro-data-import (+https://www.colletro.com)'
/** Kinds we keep: n = story, c = cover drawing */
const KINDS = new Set(['n', 'c'])
const ROLES = new Set(['w', 'p', 'a', 'i'])
const BATCH = 5000

/** Where to read the tables from: a local folder (for the first big import) or inducks.org */
export type Source = { dir: string } | { url: true }

async function* rows(table: string, source: Source): AsyncGenerator<string[]> {
  let input: NodeJS.ReadableStream
  if ('dir' in source) {
    input = createReadStream(`${source.dir}/inducks_${table}.isv`, 'utf8')
  } else {
    const res = await fetch(`${ISV}inducks_${table}.isv`, { headers: { 'User-Agent': USER_AGENT }, cache: 'no-store' })
    if (!res.ok || !res.body) throw new Error(`Inducks ${table}: HTTP ${res.status}`)
    input = Readable.fromWeb(res.body as import('stream/web').ReadableStream)
  }
  let first = true
  for await (const line of createInterface({ input, crlfDelay: Infinity })) {
    if (first) {
      first = false // header row
      continue
    }
    if (line) yield line.split('^')
  }
}

async function insertInBatches<T>(label: string, data: T[], insert: (batch: T[]) => Promise<unknown>, log: (m: string) => void) {
  for (let i = 0; i < data.length; i += BATCH) {
    await insert(data.slice(i, i + BATCH))
  }
  log(`${label}: ${data.length}`)
}

export type StoryImportReport = { entries: number; stories: number; credits: number; appearances: number; people: number; characters: number }

/**
 * Replaces all story data for the given country. Needs the issues to be
 * imported first (lib/inducks.ts); content is stored once per issue number,
 * from its regular variant.
 */
export async function importInducksStories({
  country = 'de',
  source = { url: true } as Source,
  log = console.log,
  dryRun = false,
}: { country?: string; source?: Source; log?: (m: string) => void; dryRun?: boolean } = {}): Promise<StoryImportReport> {
  // Issues we show, and for each number the variant whose content we keep
  const issues = await prisma.inducksIssue.findMany({
    where: { publication: { country } },
    select: { code: true, publicationCode: true, number: true, variant: true },
  })
  const mainOf = new Map<string, { code: string; variant: string }>() // "de/LTB 598" -> 598A
  for (const i of issues as { code: string; publicationCode: string; number: string; variant: string | null }[]) {
    const key = `${i.publicationCode} ${splitVariant(i.number).base}`
    const current = mainOf.get(key)
    // the regular issue: no letter first, then A
    if (!current || (i.variant ?? '') < current.variant) mainOf.set(key, { code: i.code, variant: i.variant ?? '' })
  }
  const keep = new Set([...mainOf.values()].map((m) => m.code))
  log(`Issues: ${keep.size} numbers`)

  // 1. Entries of those issues
  log('Reading entries')
  const entries: { code: string; issueCode: string; version: string; position: string; title: string | null }[] = []
  for await (const r of rows('entry', source)) {
    if (!r[1]?.startsWith(`${country}/`) || !keep.has(r[1]) || !r[2]) continue
    entries.push({ code: r[0], issueCode: r[1], version: r[2], position: r[5], title: r[8]?.trim() || null })
  }
  const versions = new Set(entries.map((e) => e.version))
  log(`Entries in German issues: ${entries.length}`)

  // 2. Story versions -> story, kind, pages
  log('Reading story versions')
  const versionInfo = new Map<string, { story: string; kind: string; pages: number | null }>()
  for await (const r of rows('storyversion', source)) {
    if (!versions.has(r[0]) || !KINDS.has(r[6])) continue
    versionInfo.set(r[0], { story: r[1], kind: r[6], pages: r[2] ? parseInt(r[2], 10) || null : null })
  }
  const keptEntries = entries.filter((e) => versionInfo.has(e.version))

  // German title: the one printed most often
  const titleVotes = new Map<string, Map<string, number>>()
  const germanCount = new Map<string, number>()
  for (const e of keptEntries) {
    const story = versionInfo.get(e.version)!.story
    germanCount.set(story, (germanCount.get(story) ?? 0) + 1)
    if (!e.title) continue
    const votes = titleVotes.get(story) ?? new Map<string, number>()
    votes.set(e.title, (votes.get(e.title) ?? 0) + 1)
    titleVotes.set(story, votes)
  }

  // 3. Stories
  log('Reading stories')
  const stories: { code: string; kind: string; title: string | null; originalTitle: string | null; firstDate: string | null; pages: number | null; germanCount: number }[] = []
  const storyMeta = new Map<string, { kind: string; pages: number | null }>()
  for (const v of versionInfo.values()) {
    // Versions can be parts or shortened prints; the longest one is the story
    const m = storyMeta.get(v.story)
    if (!m) storyMeta.set(v.story, { kind: v.kind, pages: v.pages })
    else if ((v.pages ?? 0) > (m.pages ?? 0)) m.pages = v.pages
  }
  for await (const r of rows('story', source)) {
    const meta = storyMeta.get(r[0])
    if (!meta) continue
    const votes = [...(titleVotes.get(r[0]) ?? new Map()).entries()].sort((a, b) => b[1] - a[1])
    stories.push({
      code: r[0],
      kind: meta.kind,
      title: votes[0]?.[0] ?? null,
      originalTitle: r[4]?.trim() || null,
      firstDate: r[2] && !r[2].startsWith('9999') ? r[2] : null,
      pages: meta.pages,
      germanCount: germanCount.get(r[0]) ?? 0,
    })
  }

  // 4. Credits and appearances, folded from versions onto stories
  log('Reading credits')
  const credits = new Map<string, { storyCode: string; personCode: string; role: string }>()
  for await (const r of rows('storyjob', source)) {
    const v = versionInfo.get(r[0])
    if (!v || !ROLES.has(r[2]) || !r[1] || r[1] === '-' || r[1] === '?') continue
    credits.set(`${v.story}|${r[1]}|${r[2]}`, { storyCode: v.story, personCode: r[1], role: r[2] })
  }
  log('Reading appearances')
  const appearances = new Map<string, { storyCode: string; characterCode: string }>()
  for await (const r of rows('appearance', source)) {
    const v = versionInfo.get(r[0])
    if (!v || v.kind !== 'n' || !r[1]) continue
    appearances.set(`${v.story}|${r[1]}`, { storyCode: v.story, characterCode: r[1] })
  }

  // 5. People and characters that occur, with how many stories they are in
  const personStories = new Map<string, Set<string>>()
  for (const c of credits.values()) {
    const set = personStories.get(c.personCode) ?? new Set<string>()
    set.add(c.storyCode)
    personStories.set(c.personCode, set)
  }
  const characterStories = new Map<string, number>()
  for (const a of appearances.values()) characterStories.set(a.characterCode, (characterStories.get(a.characterCode) ?? 0) + 1)

  log('Reading people and characters')
  const people: { code: string; name: string; country: string | null; storyCount: number }[] = []
  for await (const r of rows('person', source)) {
    const set = personStories.get(r[0])
    if (set) people.push({ code: r[0], name: r[2]?.trim() || r[0], country: r[1] || null, storyCount: set.size })
  }
  const germanName = new Map<string, string>()
  for await (const r of rows('charactername', source)) {
    if (r[1] === 'de' && characterStories.has(r[0]) && (r[3] === 'Y' || !germanName.has(r[0])) && r[2]?.trim()) germanName.set(r[0], r[2].trim())
  }
  const characters: { code: string; name: string; nameDe: string | null; storyCount: number }[] = []
  for await (const r of rows('character', source)) {
    const n = characterStories.get(r[0])
    if (n) characters.push({ code: r[0], name: r[1]?.trim() || r[0], nameDe: germanName.get(r[0]) ?? null, storyCount: n })
  }

  // 6. Replace the stored data
  const knownPeople = new Set(people.map((p) => p.code))
  const knownCharacters = new Set(characters.map((c) => c.code))
  const creditRows = [...credits.values()].filter((c) => knownPeople.has(c.personCode))
  const appearanceRows = [...appearances.values()].filter((a) => knownCharacters.has(a.characterCode))
  const report = {
    entries: keptEntries.length,
    stories: stories.length,
    credits: creditRows.length,
    appearances: appearanceRows.length,
    people: people.length,
    characters: characters.length,
  }
  if (dryRun) return report

  // Keep first-seen dates across runs
  const [seenStories, seenPeople, seenCharacters] = await Promise.all([
    prisma.inducksStory.findMany({ select: { code: true, firstSeen: true } }),
    prisma.inducksPerson.findMany({ select: { code: true, firstSeen: true } }),
    prisma.inducksCharacter.findMany({ select: { code: true, firstSeen: true } }),
  ])
  const seenMap = (list: { code: string; firstSeen: Date }[]) => new Map(list.map((x) => [x.code, x.firstSeen]))
  const storySeen = seenMap(seenStories as { code: string; firstSeen: Date }[])
  const personSeen = seenMap(seenPeople as { code: string; firstSeen: Date }[])
  const characterSeen = seenMap(seenCharacters as { code: string; firstSeen: Date }[])
  const now = new Date()
  const storyRows = stories.map((x) => ({ ...x, firstSeen: storySeen.get(x.code) ?? now }))
  const personRows = people.map((x) => ({ ...x, firstSeen: personSeen.get(x.code) ?? now }))
  const characterRows = characters.map((x) => ({ ...x, firstSeen: characterSeen.get(x.code) ?? now }))

  log('Writing')
  // One transaction: a run that stops halfway leaves last week's data in place
  await prisma.$transaction(
    async (tx: Prisma.TransactionClient) => {
      await tx.inducksAppearance.deleteMany({})
      await tx.inducksCredit.deleteMany({})
      await tx.inducksEntry.deleteMany({})
      await tx.inducksStory.deleteMany({})
      await tx.inducksPerson.deleteMany({})
      await tx.inducksCharacter.deleteMany({})
      await insertInBatches('Stories', storyRows, (b) => tx.inducksStory.createMany({ data: b, skipDuplicates: true }), log)
      await insertInBatches(
        'Entries',
        keptEntries.map((e) => ({ code: e.code, issueCode: e.issueCode, storyCode: versionInfo.get(e.version)!.story, position: e.position, title: e.title })),
        (b) => tx.inducksEntry.createMany({ data: b, skipDuplicates: true }),
        log
      )
      await insertInBatches('People', personRows, (b) => tx.inducksPerson.createMany({ data: b, skipDuplicates: true }), log)
      await insertInBatches('Characters', characterRows, (b) => tx.inducksCharacter.createMany({ data: b, skipDuplicates: true }), log)
      await insertInBatches('Credits', creditRows, (b) => tx.inducksCredit.createMany({ data: b, skipDuplicates: true }), log)
      await insertInBatches('Appearances', appearanceRows, (b) => tx.inducksAppearance.createMany({ data: b, skipDuplicates: true }), log)
    },
    { timeout: 200000, maxWait: 20000 }
  )

  await recordRelease(log)
  return report
}

const LIST_CAP = 300

/**
 * Writes the week's release notes: everything first seen since the last
 * release. The very first run only records the totals.
 */
export async function recordRelease(log: (m: string) => void = console.log) {
  const prev = (await prisma.inducksRelease.findFirst({ orderBy: { createdAt: 'desc' }, select: { createdAt: true } })) as { createdAt: Date } | null
  const [issueCount, storyCount, peopleCount, characterCount] = await Promise.all([
    prisma.inducksIssue.count(),
    prisma.inducksStory.count(),
    prisma.inducksPerson.count(),
    prisma.inducksCharacter.count(),
  ])
  const totals = { issueCount, storyCount, peopleCount, characterCount }

  if (!prev) {
    await prisma.inducksRelease.create({ data: { ...totals, baseline: true, newIssues: [], newStories: [], newPeople: [], newCharacters: [] } })
    log('Release: baseline recorded')
    return
  }

  const since = { firstSeen: { gt: prev.createdAt } }
  const [newIssueTotal, newStoryTotal] = await Promise.all([prisma.inducksIssue.count({ where: since }), prisma.inducksStory.count({ where: since })])
  const issues = (await prisma.inducksIssue.findMany({
    where: since,
    orderBy: [{ publicationCode: 'asc' }, { position: 'asc' }],
    take: LIST_CAP,
    select: { code: true, publicationCode: true, number: true, title: true, date: true, publication: { select: { title: true } } },
  })) as { code: string; publicationCode: string; number: string; title: string | null; date: string | null; publication: { title: string } }[]
  const stories = (await prisma.inducksStory.findMany({
    where: since,
    orderBy: [{ germanCount: 'desc' }, { firstDate: 'desc' }],
    take: LIST_CAP,
    select: { code: true, kind: true, title: true, originalTitle: true, firstDate: true },
  })) as { code: string; kind: string; title: string | null; originalTitle: string | null; firstDate: string | null }[]
  const credits = await creditsFor(stories.map((x) => x.code))
  const people = await prisma.inducksPerson.findMany({ where: since, orderBy: { storyCount: 'desc' }, take: LIST_CAP, select: { code: true, name: true, country: true, storyCount: true } })
  const characters = await prisma.inducksCharacter.findMany({
    where: since,
    orderBy: { storyCount: 'desc' },
    take: LIST_CAP,
    select: { code: true, name: true, nameDe: true, storyCount: true },
  })

  if (!newIssueTotal && !newStoryTotal && !people.length && !characters.length) {
    log('Release: nothing new this week')
    return
  }
  await prisma.inducksRelease.create({
    data: {
      ...totals,
      newIssueTotal,
      newStoryTotal,
      newIssues: issues.map((i) => ({ code: i.code, publicationCode: i.publicationCode, publicationTitle: i.publication.title, number: i.number, title: i.title, date: i.date })),
      newStories: stories.map((x) => ({ ...x, credits: credits.get(x.code) ?? [] })),
      newPeople: people,
      newCharacters: characters,
    },
  })
  log(`Release: ${newIssueTotal} issues, ${newStoryTotal} stories, ${people.length} people, ${characters.length} characters`)
}
