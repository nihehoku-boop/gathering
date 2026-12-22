import { prisma } from '@/lib/prisma'

/**
 * Rules for comments on blog posts ("Nicos Gedankenblasen"): signed-in
 * readers with a confirmed address write plain text, one level of replies,
 * 1,000 characters, five comments an hour. A comment with a link or a word
 * from the list below waits for an admin before others see it. The author
 * may edit for 15 minutes and delete at any time.
 */
export const MAX_LENGTH = 1000
export const PER_HOUR = 5
export const EDIT_MINUTES = 15

const HOLD_WORDS = [
  // insults
  'arschloch', 'hurensohn', 'fotze', 'wichser', 'missgeburt', 'spast', 'schlampe', 'nigger', 'neger', 'kanake', 'schwuchtel',
  'asshole', 'motherfucker', 'faggot', 'retard', 'cunt', 'whore',
  // spam
  'casino', 'viagra', 'cialis', 'bitcoin', 'crypto', 'krypto', 'forex', 'telegram', 'whatsapp', 'onlyfans', 'porn', 'escort', 'gewinnspiel',
]
const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|de|net|org|io|ru|xyz|info|biz|shop|top|me|ly|gg)\b)/i

/** Why a comment should wait for approval, or null when it can go up at once */
export function holdReason(body: string): string | null {
  if (LINK.test(body)) return 'Link'
  const lower = body.toLowerCase()
  const word = HOLD_WORDS.find((w) => lower.includes(w))
  if (word) return `Wort: ${word}`
  if (/(.)\1{9,}/.test(body)) return 'Zeichenwiederholung'
  const letters = body.replace(/[^A-Za-zÄÖÜäöüß]/g, '')
  if (letters.length >= 20 && letters.replace(/[^A-ZÄÖÜ]/g, '').length / letters.length > 0.7) return 'Großbuchstaben'
  return null
}

/** Trims the text, folds runs of blank lines and checks the length; null when it is empty or too long */
export function cleanBody(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const body = raw.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  if (!body || body.length > MAX_LENGTH) return null
  return body
}

export function editableUntil(createdAt: Date): Date {
  return new Date(createdAt.getTime() + EDIT_MINUTES * 60 * 1000)
}

/** Tells every admin that a comment waits for a look */
export async function notifyAdmins(title: string, body: string, link: string) {
  const admins = (await prisma.user.findMany({ where: { isAdmin: true }, select: { id: true } })) as { id: string }[]
  if (!admins.length) return
  await prisma.notification.createMany({
    data: admins.map((a) => ({ userId: a.id, type: 'comment-review', title, body: body.slice(0, 140), link })),
  })
}

export type CommentView = {
  id: string
  body: string
  status: 'visible' | 'held' | 'deleted'
  createdAt: string
  editedAt: string | null
  author: { name: string | null; image: string | null; isAdmin: boolean } | null
  mine: boolean
  editableUntil: string | null
  replies: CommentView[]
}
