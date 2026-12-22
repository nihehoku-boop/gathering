/**
 * Restore a Colletro backup (lib/backup.ts).
 *
 *   npx tsx scripts/restore-backup.ts list
 *   npx tsx scripts/restore-backup.ts show <public_id>             counts per table, nothing written
 *   npx tsx scripts/restore-backup.ts export <public_id> out.json  decrypted JSON to a local file
 *   npx tsx scripts/restore-backup.ts restore <public_id> --write  insert into DATABASE_URL
 *
 * "restore" only adds rows (existing ids are skipped), so it can fill an empty database or
 * bring back rows that were deleted. Point DATABASE_URL at the target first. The decrypted
 * file holds e-mail addresses and password hashes: keep it local and delete it afterwards.
 */
import { writeFile } from 'fs/promises'
import { prisma } from '@/lib/prisma'
import { BACKUP_TABLES, decryptBackup, downloadBackup, listBackups } from '@/lib/backup'

type Delegate = { createMany: (args: { data: Record<string, unknown>[]; skipDuplicates: boolean }) => Promise<{ count: number }> }

async function main() {
  const [cmd, id, arg] = process.argv.slice(2)
  if (cmd === 'list') {
    for (const b of await listBackups()) console.log(b.created_at, `${(b.bytes / 1024).toFixed(0)} KB`, b.public_id)
    return
  }
  if (!id || !['show', 'export', 'restore'].includes(cmd)) throw new Error('Usage: list | show <id> | export <id> <file> | restore <id> --write')
  const data = decryptBackup(await downloadBackup(id))
  console.log(`Backup from ${data.createdAt}`)
  for (const t of BACKUP_TABLES) console.log(`  ${t.padEnd(24)} ${data.tables[t]?.length ?? 0}`)

  if (cmd === 'export') {
    if (!arg) throw new Error('Name an output file')
    await writeFile(arg, JSON.stringify(data, null, 1))
    console.log(`Written to ${arg}. It contains personal data: delete it when you are done.`)
  }
  if (cmd === 'restore') {
    if (arg !== '--write') return console.log('Dry run. Add --write to insert these rows into DATABASE_URL.')
    for (const t of BACKUP_TABLES) {
      let rows = data.tables[t] ?? []
      const delegate = (prisma as unknown as Record<string, Delegate>)[t]
      // Folders point at parent folders: insert top-level ones first, then each level below
      if (t === 'folder') {
        const done = new Set<unknown>()
        let added = 0
        while (rows.length) {
          const level = rows.filter((r) => r.parentId === null || done.has(r.parentId))
          if (!level.length) throw new Error('Folder tree has a loop or a missing parent')
          added += (await delegate.createMany({ data: level, skipDuplicates: true })).count
          level.forEach((r) => done.add(r.id))
          rows = rows.filter((r) => !level.includes(r))
        }
        console.log(`  restored ${t}: ${added}`)
        continue
      }
      let added = 0
      for (let i = 0; i < rows.length; i += 1000) added += (await delegate.createMany({ data: rows.slice(i, i + 1000), skipDuplicates: true })).count
      console.log(`  restored ${t}: ${added}`)
    }
  }
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
