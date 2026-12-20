/**
 * Imports or refreshes every Lustiges Taschenbuch ready-made list from
 * lustiges-taschenbuch.de, copies covers to Cloudinary and pushes new volumes
 * to the collections users made from those lists.
 *
 *   npx tsx scripts/import-ltb-series.ts --dry            show what would change
 *   npx tsx scripts/import-ltb-series.ts --full           read every page of every series
 *   npx tsx scripts/import-ltb-series.ts --only=ltb-spezial,ltb-premium
 */
import { importAllLtbLists } from '@/lib/ltb-import'
import { prisma } from '@/lib/prisma'

async function main() {
  const args = process.argv.slice(2)
  const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',')
  const reports = await importAllLtbLists({
    full: args.includes('--full'),
    dryRun: args.includes('--dry'),
    keys: only,
    log: (line) => console.log(line),
  })
  console.log('\n' + 'list'.padEnd(30), 'found', 'added', 'linked', 'pushed')
  for (const r of reports) {
    console.log(
      `${r.name}${r.created ? ' (new)' : ''}`.padEnd(30),
      String(r.found).padStart(5),
      String(r.added).padStart(5),
      String(r.linkedExisting).padStart(6),
      r.coversFilled ? `${r.coversFilled} covers filled` : '',
      r.propagated ? `${r.propagated.added} items to ${r.propagated.collections} collections` : '',
    )
  }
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
