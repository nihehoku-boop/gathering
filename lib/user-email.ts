/**
 * E-mail addresses are stored in lower case. Older accounts may still have
 * capitals, so lookups ignore case.
 */
export const normalizeEmail = (email: unknown) => String(email ?? '').trim().toLowerCase()

export const emailWhere = (email: unknown) => ({ email: { equals: normalizeEmail(email), mode: 'insensitive' as const } })
