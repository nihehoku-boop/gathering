/**
 * Summaries and the filterable story list for person and character pages.
 * These pages can cover thousands of stories, so the work happens in SQL.
 */
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { unstable_cache } from 'next/cache'
import { creditsFor } from '@/lib/inducks-queries'

export type Scope = { person: string } | { character: string }

/** SQL condition: the story belongs to this person (optionally in one role) or character */
function scopeSql(scope: Scope, role?: string | null) {
  if ('person' in scope) {
    return role
      ? Prisma.sql`EXISTS (SELECT 1 FROM "InducksCredit" c WHERE c."storyCode" = s.code AND c."personCode" = ${scope.person} AND c.role = ${role})`
      : Prisma.sql`EXISTS (SELECT 1 FROM "InducksCredit" c WHERE c."storyCode" = s.code AND c."personCode" = ${scope.person})`
  }
  return Prisma.sql`EXISTS (SELECT 1 FROM "InducksAppearance" a WHERE a."storyCode" = s.code AND a."characterCode" = ${scope.character})`
}

type Count = { code: string; n: number }
const num = (rows: { code: string; n: bigint | number }[]): Count[] => rows.map((r) => ({ code: r.code, n: Number(r.n) }))

export async function profile(scope: Scope) {
  const inScope = scopeSql(scope)
  const decades = await prisma.$queryRaw<{ code: string; n: bigint }[]>`
      SELECT substr(s."firstDate", 1, 3) || '0' AS code, count(*) AS n
      FROM "InducksStory" s
      WHERE ${inScope} AND s."firstDate" ~ '^[0-9]{4}'
      GROUP BY 1 ORDER BY 1`
  const series = await prisma.$queryRaw<{ code: string; n: bigint }[]>`
      SELECT i."publicationCode" AS code, count(DISTINCT e."issueCode") AS n
      FROM "InducksStory" s
      JOIN "InducksEntry" e ON e."storyCode" = s.code
      JOIN "InducksIssue" i ON i.code = e."issueCode"
      WHERE ${inScope}
      GROUP BY 1 ORDER BY 2 DESC LIMIT 8`
  const span = (await prisma.$queryRaw<{ min: string | null; max: string | null }[]>`
    SELECT min(substr(s."firstDate", 1, 4)) AS min, max(substr(s."firstDate", 1, 4)) AS max
    FROM "InducksStory" s WHERE ${inScope} AND s."firstDate" ~ '^[0-9]{4}'`) as { min: string | null; max: string | null }[]
  const top = await prisma.$queryRaw<{ code: string }[]>`
    SELECT s.code FROM "InducksStory" s
    WHERE ${inScope} AND s.kind = 'n'
    ORDER BY s."germanCount" DESC, s."firstDate" ASC LIMIT 10`
  const seriesTitles = (await prisma.inducksPublication.findMany({
    where: { code: { in: (series as { code: string }[]).map((r) => r.code) } },
    select: { code: true, title: true },
  })) as { code: string; title: string }[]
  const titleOf = new Map(seriesTitles.map((p) => [p.code, p.title]))

  return {
    years: { from: span[0]?.min ?? null, to: span[0]?.max ?? null },
    decades: num(decades),
    series: num(series).map((r) => ({ ...r, title: titleOf.get(r.code) ?? r.code })),
    top: await storiesByCode((top as { code: string }[]).map((t) => t.code)),
  }
}

/** People who worked on the same stories as this person */
export async function partnersOf(personCode: string) {
  const rows = num(
    await prisma.$queryRaw<{ code: string; n: bigint }[]>`
      SELECT c2."personCode" AS code, count(DISTINCT c2."storyCode") AS n
      FROM "InducksCredit" c1
      JOIN "InducksCredit" c2 ON c2."storyCode" = c1."storyCode" AND c2."personCode" <> c1."personCode"
      WHERE c1."personCode" = ${personCode}
      GROUP BY 1 ORDER BY 2 DESC LIMIT 12`
  )
  return withNames(rows, 'person')
}

/** Characters most often in this person's stories, or next to this character */
export async function charactersWith(scope: Scope) {
  const rows =
    'person' in scope
      ? await prisma.$queryRaw<{ code: string; n: bigint }[]>`
          SELECT a."characterCode" AS code, count(DISTINCT a."storyCode") AS n
          FROM "InducksCredit" c JOIN "InducksAppearance" a ON a."storyCode" = c."storyCode"
          WHERE c."personCode" = ${scope.person}
          GROUP BY 1 ORDER BY 2 DESC LIMIT 12`
      : await prisma.$queryRaw<{ code: string; n: bigint }[]>`
          SELECT a2."characterCode" AS code, count(*) AS n
          FROM "InducksAppearance" a1 JOIN "InducksAppearance" a2 ON a2."storyCode" = a1."storyCode" AND a2."characterCode" <> a1."characterCode"
          WHERE a1."characterCode" = ${scope.character}
          GROUP BY 1 ORDER BY 2 DESC LIMIT 12`
  return withNames(num(rows), 'character')
}

/** Artists who drew this character most */
export async function artistsOf(characterCode: string) {
  const rows = num(
    await prisma.$queryRaw<{ code: string; n: bigint }[]>`
      SELECT c."personCode" AS code, count(DISTINCT c."storyCode") AS n
      FROM "InducksAppearance" a JOIN "InducksCredit" c ON c."storyCode" = a."storyCode" AND c.role = 'a'
      WHERE a."characterCode" = ${characterCode}
      GROUP BY 1 ORDER BY 2 DESC LIMIT 12`
  )
  return withNames(rows, 'person')
}

async function withNames(rows: Count[], kind: 'person' | 'character') {
  const codes = rows.map((r) => r.code)
  const names =
    kind === 'person'
      ? ((await prisma.inducksPerson.findMany({ where: { code: { in: codes } }, select: { code: true, name: true } })) as { code: string; name: string }[]).map((p) => ({ ...p, nameDe: null as string | null }))
      : ((await prisma.inducksCharacter.findMany({ where: { code: { in: codes } }, select: { code: true, name: true, nameDe: true } })) as { code: string; name: string; nameDe: string | null }[])
  const byCode = new Map(names.map((p) => [p.code, p]))
  return rows.filter((r) => byCode.has(r.code)).map((r) => ({ ...r, name: byCode.get(r.code)!.name, nameDe: byCode.get(r.code)!.nameDe }))
}

async function storiesByCode(codes: string[]) {
  if (!codes.length) return []
  const stories = (await prisma.inducksStory.findMany({
    where: { code: { in: codes } },
    select: { code: true, kind: true, title: true, originalTitle: true, firstDate: true, pages: true, germanCount: true },
  })) as {
    code: string
    kind: string
    title: string | null
    originalTitle: string | null
    firstDate: string | null
    pages: number | null
    germanCount: number
  }[]
  const credits = await creditsFor(codes)
  const byCode = new Map(stories.map((s) => [s.code, s]))
  return codes.filter((c) => byCode.has(c)).map((c) => ({ ...byCode.get(c)!, credits: credits.get(c) ?? [] }))
}

export type StoryQuery = {
  scope: Scope
  role?: string | null
  decade?: string | null // "1950"
  series?: string | null // "de/LTB"
  q?: string | null
  sort?: 'printed' | 'oldest' | 'newest'
  page?: number
}
export const PAGE_SIZE = 50

/** One page of stories for the explorer, with the total for the filters */
export async function searchStories({ scope, role, decade, series, q, sort = 'printed', page = 0 }: StoryQuery) {
  const conditions = [scopeSql(scope, role)]
  if (decade && /^\d{4}$/.test(decade)) {
    conditions.push(Prisma.sql`s."firstDate" >= ${decade} AND s."firstDate" < ${String(Number(decade) + 10)}`)
  }
  if (series) {
    conditions.push(
      Prisma.sql`EXISTS (SELECT 1 FROM "InducksEntry" e JOIN "InducksIssue" i ON i.code = e."issueCode" WHERE e."storyCode" = s.code AND i."publicationCode" = ${series})`
    )
  }
  if (q) {
    const like = `%${q.replace(/[%_\\]/g, (m) => '\\' + m)}%`
    conditions.push(Prisma.sql`(s.title ILIKE ${like} OR s."originalTitle" ILIKE ${like})`)
  }
  const where = Prisma.join(conditions, ' AND ')
  const order =
    sort === 'oldest'
      ? Prisma.sql`s."firstDate" ASC NULLS LAST, s.code`
      : sort === 'newest'
        ? Prisma.sql`s."firstDate" DESC NULLS LAST, s.code`
        : Prisma.sql`s."germanCount" DESC, s."firstDate" ASC NULLS LAST, s.code`
  const offset = Math.max(0, page) * PAGE_SIZE
  const rows = await prisma.$queryRaw<{ code: string }[]>`SELECT s.code FROM "InducksStory" s WHERE ${where} ORDER BY ${order} LIMIT ${PAGE_SIZE} OFFSET ${offset}`
  const total = await prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM "InducksStory" s WHERE ${where}`
  return { stories: await storiesByCode((rows as { code: string }[]).map((r) => r.code)), total: Number((total as { n: bigint }[])[0]?.n ?? 0) }
}

/**
 * Everything a person or character page shows above the list. Inducks data
 * changes once a week, so it is cached for a day; the queries run one after
 * another so a page view holds at most one database connection.
 */
export const personPageData = unstable_cache(
  async (code: string) => {
    const roleRows = (await prisma.inducksCredit.groupBy({ by: ['role'], where: { personCode: code }, _count: { _all: true } })) as { role: string; _count: { _all: number } }[]
    const data = await profile({ person: code })
    const partners = await partnersOf(code)
    const characters = await charactersWith({ person: code })
    return { roles: roleRows.map((r) => ({ code: r.role, n: r._count._all })), data, partners, characters }
  },
  ['inducks-person-page-v1'],
  { revalidate: 86400, tags: ['inducks'] }
)

export const characterPageData = unstable_cache(
  async (code: string) => {
    const data = await profile({ character: code })
    const others = await charactersWith({ character: code })
    const artists = await artistsOf(code)
    return { data, others, artists }
  },
  ['inducks-character-page-v1'],
  { revalidate: 86400, tags: ['inducks'] }
)

export const cachedSearchStories = unstable_cache(async (query: StoryQuery) => searchStories(query), ['inducks-story-search-v1'], {
  revalidate: 86400,
  tags: ['inducks'],
})
