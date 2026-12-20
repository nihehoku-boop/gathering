import { v2 as cloudinary } from 'cloudinary'
import { prisma } from '@/lib/prisma'
import { fetchLtbIssues, fetchLtbReleaseDate, fetchLtbSeriesLogo, LTB_ORIGIN, type LtbIssue } from '@/lib/ltb-source'
import { propagateRecommendedCollection } from '@/lib/recommended-sync'

/**
 * The Lustiges Taschenbuch ready-made lists and the publisher pages they are
 * read from. One list can collect several one-off series.
 */
export interface LtbListConfig {
  key: string
  name: string
  paths: string[]
  description: string
  /** Year editions without a running number get numbered in release order */
  renumber?: boolean
  /** Prefix each title with its series, for lists that mix series */
  prefixSeries?: boolean
  /** Fixed volume numbers by the end of the issue URL, e.g. { 'ltb-camping/band-2': 10 }, to follow Inducks */
  numbers?: Record<string, number>
}

const SERIES = (key: string, name: string, slug: string, description: string): LtbListConfig => ({
  key,
  name,
  paths: [`/ausgaben/nebenreihen/${slug}`],
  description,
})

export const LTB_LISTS: LtbListConfig[] = [
  {
    key: 'ltb',
    name: 'Lustiges Taschenbuch',
    paths: ['/ausgaben/alle-ausgaben'],
    description: 'Every volume of the main Lustiges Taschenbuch series since 1967.',
  },
  SERIES('ltb-enten-edition', 'LTB Enten-Edition', 'enten-edition', 'Each volume puts one Entenhausen character or theme in the spotlight.'),
  SERIES('ltb-spezial', 'LTB Spezial', 'spezial', 'Themed 512-page volumes, every two months since 1997.'),
  SERIES('ltb-premium', 'LTB Premium', 'premium', 'Hardcover volumes with long stories and bonus material.'),
  SERIES('ltb-premium-plus', 'LTB Premium +', 'ltb-premium-plus', 'The extra-thick Premium volumes from 2019 to 2022.'),
  SERIES('ltb-ultimate-phantomias', 'LTB Ultimate Phantomias', 'ultimate-phantomias', 'The complete Phantomias saga, 2015 to 2022.'),
  SERIES('ltb-phantomias-collection', 'LTB Phantomias Collection', 'LTB-Phantomias-Collection', 'Phantomias stories collected from 2025 on.'),
  SERIES('ltb-maus-edition', 'LTB Maus-Edition', 'maus-edition', 'Volumes around Micky, Minnie, Goofy and friends.'),
  SERIES('ltb-crime', 'LTB Crime', 'crime', 'Detective stories from Entenhausen.'),
  SERIES('ltb-young-comics', 'LTB Young Comics', 'ltb-young-comics', 'Stories for younger readers, since 2022.'),
  SERIES('ltb-abenteuer', 'LTB Abenteuer', 'LTB-Abenteuer', 'Adventure volumes, since 2023.'),
  SERIES('ltb-classic-edition', 'LTB Classic Edition', 'ltb-classic-edition', 'Classic stories in their original look, 2019 to 2022.'),
  {
    key: 'ltb-sondereditionen',
    name: 'LTB Sondereditionen',
    description: 'Anniversary and special editions, usually four volumes a year.',
    // The 2020 literature edition has its own page on the publisher's site
    paths: ['/ausgaben/nebenreihen/sondereditionen', '/ausgaben/nebenreihen/ltb-literatur'],
  },
  SERIES('ltb-entenhausen-stars', 'LTB Entenhausen Stars', 'LTB-Entenhausen-Stars', 'One Entenhausen character per volume, 2023 to 2026.'),
  SERIES('ltb-weihnachten', 'LTB Weihnachten', 'weihnachten', 'The yearly Christmas volume.'),
  SERIES('ltb-ostern', 'LTB Ostern', 'ostern', 'The yearly Easter volume.'),
  SERIES('ltb-sommer', 'LTB Sommer', 'sommer', 'The yearly summer volume.'),
  SERIES('ltb-halloween', 'LTB Halloween', 'halloween', 'The yearly Halloween volume.'),
  SERIES('ltb-winter', 'LTB Winter', 'winter', 'Winter volumes.'),
  SERIES('ltb-advent', 'LTB Advent', 'advent', 'Advent volumes.'),
  SERIES('ltb-nikolaus', 'LTB Nikolaus', 'ltb-nikolaus', 'Small volumes for Saint Nicholas Day.'),
  SERIES('ltb-royal', 'LTB Royal', 'royal', 'Stories of kings, queens and castles.'),
  SERIES('ltb-collection', 'LTB Collection', 'collection', 'Collected story cycles.'),
  SERIES('ltb-praesentiert', 'LTB präsentiert', 'ltb-praesentiert', 'Volumes dedicated to one artist.'),
  SERIES('ltb-english', 'LTB English', 'english', 'Lustiges Taschenbuch in English.'),
  SERIES('ltb-mini-pocket', 'LTB Mini Pocket', 'mini-pocket', 'The small format, 2004 to 2010.'),
  SERIES('ltb-extra', 'LTB Extra', 'extra', 'Football volumes for the big tournaments.'),
  SERIES('ltb-exklusiv', 'LTB Exklusiv', 'exklusiv', 'Exclusive volumes.'),
  SERIES('ltb-mundart', 'LTB Mundart', 'mundart', 'Stories in German dialects.'),
  SERIES('ltb-lesespass', 'LTB Lesespaß', 'ltb-lesespass', 'Volumes for first-time readers.'),
  SERIES('ltb-ducktales', 'LTB DuckTales', 'ducktales', 'Stories from the DuckTales series.'),
  SERIES('ltb-fantasy', 'LTB Fantasy', 'fantasy', 'The fantasy year 2013.'),
  SERIES('ltb-fantasy-entenhausen', 'LTB Fantasy Entenhausen', 'LTB-Fantasy-Entenhausen', 'Fantasy volumes from 2022.'),
  SERIES('ltb-history', 'LTB History', 'history', 'The history year 2014.'),
  SERIES('ltb-galaxy', 'LTB Galaxy', 'galaxy', 'Space volumes from 2018.'),
  SERIES('ltb-space', 'LTB Space', 'LTB-Space', 'Space volumes from 2025.'),
  SERIES('ltb-weltreise', 'LTB Weltreise', 'ltb-weltreise', 'A trip around the world, 2021.'),
  SERIES('ltb-europareise', 'LTB Europareise', 'LTB-Europareise', 'A trip through Europe, 2026.'),
  SERIES('ltb-mystery', 'LTB Mystery', 'LTB-Mystery', 'Mystery volumes, 2026.'),
  SERIES('ltb-geschenk', 'LTB Geschenk', 'geschenk', 'Gift volumes.'),
  SERIES('ltb-sommerspiele', 'LTB Sommerspiele', 'sommerspiele', 'Volumes for the 2016 summer games.'),
  {
    // Inducks counts these one-off themes as one series, "Sonderband: Freizeit"; the numbers follow Inducks
    key: 'ltb-freizeit',
    name: 'LTB Freizeit',
    description: 'Holiday and hobby volumes, from Balkonien to Schwimmen.',
    prefixSeries: true,
    paths: ['LTB-Balkonien', 'LTB-Camping', 'wandern', 'LTB-Adventszeit', 'LTB-Fitness', 'ltb-klettern', 'ltb-schlager', 'ltb-fahrrad', 'LTB-Schwimmen'].map(
      (slug) => `/ausgaben/nebenreihen/${slug}`
    ),
    numbers: {
      'ltb-balkonien/band-1': 1,
      'ltb-camping/band-1': 2,
      'wandern/wandern-band-1': 3,
      'ltb-adventszeit/band-1': 4,
      'ltb-fitness/band-1': 5,
      'ltb-klettern/band-1': 6,
      'ltb-schlager/band-1': 7,
      'ltb-fahrrad/band-1': 8,
      'ltb-schwimmen/band-1': 9,
      'ltb-camping/band-2': 10,
    },
  },
  SERIES('ltb-kleine-helden', 'LTB Kleine Helden', 'LTB-Kleine-Helden', 'Stories about the small heroes of Entenhausen, since 2026.'),
  SERIES('ltb-musical', 'LTB Musical', 'LTB-Musical', 'Musical volumes, since 2026.'),
  SERIES('ltb-heavy-metal', 'LTB Heavy Metal', 'LTB-Heavy-Metal', 'Heavy metal volumes, since 2025.'),
  SERIES('ltb-sonderband', 'LTB Sonderband', 'sonderband', 'Anniversary volumes for Donald and Micky.'),
  {
    key: 'ltb-themenbaende',
    name: 'LTB Themenbände',
    description: 'One-off themed volumes, from the cookbook to the puzzle book.',
    prefixSeries: true,
    paths: [
      // Series of their own (Freizeit, Kleine Helden, Musical, Heavy Metal) have their own lists
      'LTB-Disney-100', 'ltb-kochbuch', 'malbuch', 'ltb-raetsel', 'LTB-Dagobert-Duck',
    ].map((slug) => `/ausgaben/nebenreihen/${slug}`),
  },
]
// Slugs of these series carry years or anniversaries, not volume numbers
for (const key of ['ltb-sondereditionen', 'ltb-sonderband']) LTB_LISTS.find((l) => l.key === key)!.renumber = true

// ---------------------------------------------------------------------------

function fixedNumber(config: LtbListConfig, url: string): number | null {
  if (!config.numbers) return null
  const tail = url.toLowerCase().split('/nebenreihen/')[1] ?? ''
  return config.numbers[tail] ?? null
}

let cloudinaryReady: boolean | null = null
function ensureCloudinary() {
  if (cloudinaryReady !== null) return cloudinaryReady
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env
  cloudinaryReady = Boolean(cloud && key && secret)
  if (cloudinaryReady) cloudinary.config({ cloud_name: cloud!.trim(), api_key: key!.trim(), api_secret: secret!.trim() })
  return cloudinaryReady
}

/**
 * Copies a cover from the publisher into our Cloudinary account. The public
 * id is derived from the source, so running the import twice reuses the
 * first upload.
 */
export async function storeCover(sourceUrl: string, publicId: string, folder = 'gathering/ltb'): Promise<string | null> {
  if (!ensureCloudinary()) return null
  try {
    const result = await cloudinary.uploader.upload(sourceUrl, {
      public_id: publicId,
      folder,
      overwrite: false,
      resource_type: 'image',
      transformation: [{ width: 480, crop: 'limit' }],
    })
    return result.secure_url
  } catch {
    return null
  }
}

function coverId(issue: LtbIssue) {
  return issue.url.replace(LTB_ORIGIN, '').replace(/^\/ausgaben\//, '').replace(/[^a-zA-Z0-9/_-]+/g, '-').replace(/\//g, '__')
}

/** "13.01.2026" to "2026-01-13", the format the date field expects */
function isoDate(date: string | null) {
  const m = date?.match(/^(\d{2})\.(\d{2})\.(\d{4})$/)
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null
}

const LABELS: Record<string, string> = { raetsel: 'Rätsel', lesespass: 'Lesespaß', 'disney-100': 'Disney 100' }

function seriesLabel(path: string) {
  const slug = path.slice(path.lastIndexOf('/') + 1)
  const bare = slug.replace(/^ltb-/i, '').toLowerCase()
  if (LABELS[bare]) return LABELS[bare]
  return slug.replace(/^ltb-/i, '').split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
}

export interface ImportOptions {
  /** Read every page of every series; otherwise only the newest page */
  full?: boolean
  /** Stop adding more than this many items in one run (covers take time) */
  limit?: number
  /** Called with progress lines */
  log?: (line: string) => void
  /** Do not write anything */
  dryRun?: boolean
}

export interface ListReport {
  key: string
  name: string
  created: boolean
  found: number
  added: number
  linkedExisting: number
  coversFilled?: number
  propagated?: { collections: number; added: number }
}

/**
 * Brings one list up to date: creates it when missing, adds volumes the
 * publisher lists that we do not have, then pushes new volumes to every user
 * collection made from the list.
 */
export async function importLtbList(config: LtbListConfig, options: ImportOptions = {}): Promise<ListReport> {
  const log = options.log ?? (() => {})
  const report: ListReport = { key: config.key, name: config.name, created: false, found: 0, added: 0, linkedExisting: 0 }

  // Gather issues of all source series, oldest first
  const gathered: Array<LtbIssue & { label: string }> = []
  for (const path of config.paths) {
    const issues = await fetchLtbIssues({ path }, options.full ? 60 : 1)
    for (const issue of issues.reverse()) gathered.push({ ...issue, label: seriesLabel(path) })
  }
  if (config.renumber) {
    // Editions without running numbers: order by the year in slug or title
    const year = (i: LtbIssue) => Number(`${i.slug} ${i.name}`.match(/\b(19|20)\d{2}\b/)?.[0] ?? 0)
    gathered.sort((a, b) => year(a) - year(b))
  }
  report.found = gathered.length
  if (gathered.length === 0) return report

  let collection = await prisma.recommendedCollection.findUnique({ where: { sourceKey: config.key } })
  if (!collection) {
    // Adopt a list an admin made by hand before the importer existed
    collection = await prisma.recommendedCollection.findFirst({ where: { name: config.name, sourceKey: null } })
    if (collection && !options.dryRun) {
      collection = await prisma.recommendedCollection.update({ where: { id: collection.id }, data: { sourceKey: config.key } })
    }
  }

  type Existing = { id: string; number: number | null; sourceUrl: string | null; image: string | null }
  const existing: Existing[] = collection
    ? await prisma.recommendedItem.findMany({
        where: { recommendedCollectionId: collection.id },
        select: { id: true, number: true, sourceUrl: true, image: true },
      })
    : []
  const byUrl = new Set(existing.map((i) => i.sourceUrl).filter(Boolean))
  const byNumber = new Map(existing.filter((i) => i.number != null && !i.sourceUrl).map((i) => [i.number!, i.id]))
  let nextNumber = Math.max(0, ...existing.map((i) => i.number ?? 0))

  const fresh: typeof gathered = []
  for (const issue of gathered) {
    if (byUrl.has(issue.url)) continue
    // Hand-made lists: claim the matching numbered item instead of adding a twin
    const twin = !config.renumber && !config.prefixSeries && issue.number != null ? byNumber.get(issue.number) : undefined
    if (twin) {
      byNumber.delete(issue.number!)
      if (!options.dryRun) await prisma.recommendedItem.update({ where: { id: twin }, data: { sourceUrl: issue.url } })
      report.linkedExisting++
      continue
    }
    fresh.push(issue)
  }

  // Volumes we already have but without a cover: take the publisher's
  let coversFilled = 0
  if (!options.dryRun && collection) {
    const coverByUrl = new Map(gathered.map((i) => [i.url, i]))
    const twinUrl = new Map(gathered.filter((i) => i.number != null).map((i) => [i.number!, i.url]))
    for (const item of existing.filter((i) => !i.image)) {
      const issue = coverByUrl.get(item.sourceUrl ?? (item.number != null ? twinUrl.get(item.number) ?? '' : ''))
      if (!issue?.cover) continue
      const image = await storeCover(issue.cover, coverId(issue))
      if (!image) continue
      await prisma.recommendedItem.update({ where: { id: item.id }, data: { image } })
      coversFilled++
    }
    if (coversFilled) log(`  ${config.name}: ${coversFilled} missing covers filled`)
  }
  report.coversFilled = coversFilled

  const todo = options.limit ? fresh.slice(0, options.limit) : fresh
  if (options.dryRun || (todo.length === 0 && !coversFilled)) {
    report.added = options.dryRun ? todo.length : 0
    return report
  }

  if (!collection) {
    // The series logo when the publisher has one, else the newest cover
    const logo = config.paths.length === 1 ? await fetchLtbSeriesLogo(config.paths[0]) : null
    const teaser = gathered[gathered.length - 1]
    const cover =
      (logo && (await storeCover(logo, `${config.key}__logo`))) ||
      (teaser.cover ? await storeCover(teaser.cover, `${config.key}__list`) : null)
    collection = await prisma.recommendedCollection.create({
      data: {
        name: config.name,
        description: config.description,
        category: 'Comics',
        template: 'comic-book',
        coverImage: cover,
        coverImageFit: 'contain',
        tags: JSON.stringify(['Lustiges Taschenbuch', 'Disney']),
        isPublic: true,
        sourceKey: config.key,
      },
    })
    report.created = true
    log(`created list ${config.name}`)
  }

  const today = new Date().toISOString().slice(0, 10)
  for (const issue of todo) {
    const releaseDate = isoDate(await fetchLtbReleaseDate(issue.url))
    // The publisher lists the next volume weeks ahead; add it once it is out
    if (releaseDate && releaseDate > today) {
      log(`  · ${config.name}: ${issue.name} comes out ${releaseDate}, skipped for now`)
      continue
    }
    const image = issue.cover ? await storeCover(issue.cover, coverId(issue)) : null
    const fixed = fixedNumber(config, issue.url)
    const keepNumber = !config.renumber && !config.prefixSeries && issue.number != null
    const number = fixed ?? (keepNumber ? issue.number! : ++nextNumber)
    if (keepNumber || fixed !== null) nextNumber = Math.max(nextNumber, number)
    const name = config.prefixSeries ? `${issue.label}: ${issue.name}` : issue.name
    await prisma.recommendedItem.create({
      data: {
        recommendedCollectionId: collection.id,
        number,
        name,
        image,
        sourceUrl: issue.url,
        customFields: JSON.stringify(releaseDate ? { publisher: 'Egmont Ehapa', releaseDate } : { publisher: 'Egmont Ehapa' }),
      },
    })
    report.added++
    log(`  + ${config.name} ${number} ${name}${image ? '' : ' (no cover)'}`)
  }
  if (report.added === 0 && !coversFilled) return report

  await prisma.recommendedCollection.update({ where: { id: collection.id }, data: { updatedAt: new Date() } })
  const pushed = await propagateRecommendedCollection(collection.id)
  report.propagated = { collections: pushed.collections, added: pushed.added }
  return report
}

/** Runs every LTB list; used by the cron job and the import script. */
export async function importAllLtbLists(options: ImportOptions & { keys?: string[] } = {}) {
  const reports: ListReport[] = []
  let budget = options.limit
  for (const config of LTB_LISTS) {
    if (options.keys && !options.keys.includes(config.key)) continue
    if (budget !== undefined && budget <= 0) break
    try {
      const r = await importLtbList(config, { ...options, limit: budget })
      reports.push(r)
      if (budget !== undefined) budget -= r.added
    } catch (error) {
      options.log?.(`! ${config.name}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  return reports
}
