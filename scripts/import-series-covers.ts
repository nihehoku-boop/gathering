/**
 * Attaches covers to the ready-made list of an Inducks series. The map file
 * is JSON, { "<Inducks issue number>": "<image URL or local file>" }, e.g.
 * { "1961-26": "/tmp/covers/288.jpg" }. Pictures go to Cloudinary; issues
 * that already have a cover are left alone. With --link the URLs are stored
 * as they are and the pictures stay on the source's server (Comic Vine only
 * allows linking, not copying).
 *
 *   npx tsx scripts/import-series-covers.ts --code=de/MM --map=covers.json --dry
 *   npx tsx scripts/import-series-covers.ts --code=de/MM --map=covers.json
 */
import { readFileSync } from 'fs'
import { prisma } from '@/lib/prisma'
import { codeToSlug } from '@/lib/inducks-shared'
import { ensureSeriesList } from '@/lib/inducks'
import { storeCover } from '@/lib/ltb-import'

async function main() {
  const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)
  const code = arg('code')
  const mapFile = arg('map')
  const dry = process.argv.includes('--dry')
  const link = process.argv.includes('--link')
  if (!code || !mapFile) throw new Error('--code and --map are required')
  const map = JSON.parse(readFileSync(mapFile, 'utf8')) as Record<string, string>
  const slug = codeToSlug(code)

  const list = dry
    ? await prisma.recommendedCollection.findFirst({ where: { inducksCode: code }, orderBy: { createdAt: 'asc' }, select: { id: true } })
    : await ensureSeriesList(code)
  const items = list
    ? ((await prisma.recommendedItem.findMany({ where: { recommendedCollectionId: list.id }, select: { id: true, sourceUrl: true, image: true } })) as { id: string; sourceUrl: string | null; image: string | null }[])
    : []
  const byBase = new Map(items.filter((i) => i.sourceUrl?.startsWith(`inducks:${code}#`)).map((i) => [i.sourceUrl!.split('#')[1], i]))
  console.log(`${code}: list ${list?.id ?? '(created on write)'}, ${items.length} items, ${Object.keys(map).length} covers in the map`)

  let added = 0
  let skipped = 0
  let missing = 0
  let failed = 0
  for (const [base, source] of Object.entries(map)) {
    const item = byBase.get(base)
    if (list && !item) {
      missing++
      continue
    }
    if (item?.image) {
      skipped++
      continue
    }
    if (dry) {
      added++
      continue
    }
    const image = link ? source : await storeCover(source, `${slug}__${base}`, `gathering/covers/${slug}`)
    if (!image) {
      failed++
      console.log(`! ${base}: upload failed`)
      continue
    }
    await prisma.recommendedItem.update({ where: { id: item!.id }, data: { image } })
    added++
    if (added % 100 === 0) console.log(`  ${added} covers`)
  }
  console.log(`${dry ? 'would add' : 'added'} ${added}, already had a cover ${skipped}, no such issue ${missing}, failed ${failed}`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
    process.exit(process.exitCode ?? 0)
  })
