import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'crypto'
import { gzipSync, gunzipSync } from 'zlib'
import { v2 as cloudinary } from 'cloudinary'
import { prisma } from '@/lib/prisma'

/**
 * Nightly backup of everything people entered: accounts, collections, items, wishlists,
 * community lists and our ready-made lists. The Inducks catalogue is left out because the
 * import crons can rebuild it at any time.
 *
 * The file is gzipped JSON, encrypted with AES-256-GCM (it holds e-mail addresses and
 * password hashes) and stored as an authenticated raw file in Cloudinary, which nobody can
 * open without a signed URL. The newest KEEP files are kept.
 */

/** Tables in restore order: every table comes after the ones it points to */
export const BACKUP_TABLES = [
  'user',
  'account',
  'session',
  'verificationToken',
  'folder',
  'recommendedCollection',
  'recommendedItem',
  'communityCollection',
  'collection',
  'item',
  'communityCollectionVote',
  'communityItem',
  'wishlist',
  'wishlistItem',
  'contentReport',
  'blogPost',
  'blogComment',
  'blogCommentReport',
  'notification',
] as const

export type BackupTable = (typeof BACKUP_TABLES)[number]
export type BackupFile = { version: 1; createdAt: string; tables: Record<BackupTable, Record<string, unknown>[]> }

export const BACKUP_FOLDER = 'colletro-backups'
const KEEP = 30
const PAGE = 5000
const MAGIC = Buffer.from('CBK1')
// Cloudinary's free plan takes raw files up to 10 MB
const MAX_BYTES = 10 * 1024 * 1024

type Delegate = { findMany: (args: { take: number; skip: number; orderBy?: Record<string, 'asc'> }) => Promise<Record<string, unknown>[]> }

/** Reads every backed-up table page by page */
export async function collectBackup(): Promise<BackupFile> {
  const tables = {} as BackupFile['tables']
  for (const name of BACKUP_TABLES) {
    const delegate = (prisma as unknown as Record<string, Delegate>)[name]
    // VerificationToken has no id column; its rows are few, so it is read in one go
    // Comments by date, so a reply is restored after the comment it answers
    const orderBy: Record<string, 'asc'> | undefined = name === 'verificationToken' ? undefined : name === 'blogComment' ? { createdAt: 'asc' as const } : { id: 'asc' as const }
    const rows: Record<string, unknown>[] = []
    for (let skip = 0; ; skip += PAGE) {
      const page = await delegate.findMany({ take: PAGE, skip, ...(orderBy ? { orderBy } : {}) })
      rows.push(...page)
      if (page.length < PAGE) break
    }
    tables[name] = rows
  }
  return { version: 1, createdAt: new Date().toISOString(), tables }
}

/** BACKUP_ENCRYPTION_KEY (32 bytes, base64) if set, otherwise derived from NEXTAUTH_SECRET */
function backupKey(): Buffer {
  const own = process.env.BACKUP_ENCRYPTION_KEY?.trim()
  if (own) {
    const key = Buffer.from(own, 'base64')
    if (key.length !== 32) throw new Error('BACKUP_ENCRYPTION_KEY must be 32 bytes in base64')
    return key
  }
  const secret = process.env.NEXTAUTH_SECRET
  if (!secret) throw new Error('Neither BACKUP_ENCRYPTION_KEY nor NEXTAUTH_SECRET is set')
  return Buffer.from(hkdfSync('sha256', secret, 'colletro', 'backup-v1', 32))
}

export function encryptBackup(data: BackupFile): Buffer {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', backupKey(), iv)
  const body = Buffer.concat([cipher.update(gzipSync(JSON.stringify(data))), cipher.final()])
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), body])
}

export function decryptBackup(file: Buffer): BackupFile {
  if (!file.subarray(0, 4).equals(MAGIC)) throw new Error('Not a Colletro backup file')
  const iv = file.subarray(4, 16)
  const tag = file.subarray(16, 32)
  const decipher = createDecipheriv('aes-256-gcm', backupKey(), iv)
  decipher.setAuthTag(tag)
  const zipped = Buffer.concat([decipher.update(file.subarray(32)), decipher.final()])
  return JSON.parse(gunzipSync(zipped).toString('utf8'))
}

function configureCloudinary() {
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env
  if (!cloud || !key || !secret) throw new Error('Cloudinary is not configured')
  cloudinary.config({ cloud_name: cloud.trim(), api_key: key.trim(), api_secret: secret.trim(), secure: true })
}

/** Makes a backup, stores it and removes the ones past the newest KEEP */
export async function runBackup() {
  const data = await collectBackup()
  const file = encryptBackup(data)
  if (file.length > MAX_BYTES) throw new Error(`Backup is ${(file.length / 1048576).toFixed(1)} MB, above the 10 MB Cloudinary limit`)
  // A round trip before uploading: a file we could not read back would be worth nothing
  const check = decryptBackup(file)
  if (check.tables.user.length !== data.tables.user.length) throw new Error('Backup did not read back correctly')

  configureCloudinary()
  const publicId = `backup-${data.createdAt.replace(/[:.]/g, '-')}.cbk`
  const uploaded = await new Promise<{ public_id: string; bytes: number }>((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ resource_type: 'raw', type: 'authenticated', folder: BACKUP_FOLDER, public_id: publicId, overwrite: false }, (error, result) =>
        error || !result ? reject(error ?? new Error('Upload failed')) : resolve(result)
      )
      .end(file)
  })

  const removed = await pruneBackups()
  const counts = Object.fromEntries(BACKUP_TABLES.map((t) => [t, data.tables[t].length]))
  return { publicId: uploaded.public_id, bytes: uploaded.bytes, counts, removed }
}

/** All stored backups, newest first */
export async function listBackups(): Promise<{ public_id: string; bytes: number; created_at: string }[]> {
  configureCloudinary()
  const res = await cloudinary.api.resources({ resource_type: 'raw', type: 'authenticated', prefix: `${BACKUP_FOLDER}/`, max_results: 500 })
  return (res.resources as { public_id: string; bytes: number; created_at: string }[]).sort((a, b) => b.created_at.localeCompare(a.created_at))
}

async function pruneBackups() {
  const old = (await listBackups()).slice(KEEP).map((r) => r.public_id)
  if (old.length) await cloudinary.api.delete_resources(old, { resource_type: 'raw', type: 'authenticated' })
  return old.length
}

/** Downloads one stored backup (for the restore script) */
export async function downloadBackup(publicId: string): Promise<Buffer> {
  configureCloudinary()
  const url = cloudinary.url(publicId, { resource_type: 'raw', type: 'authenticated', sign_url: true, secure: true })
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Download failed: ${res.status}`)
  return Buffer.from(await res.arrayBuffer())
}
