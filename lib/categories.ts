/**
 * Colletro is for Disney comics, so there is one category. The helpers stay
 * so older code paths and imported data keep working.
 */

export const AVAILABLE_CATEGORIES = ['Comics'] as const

export type Category = typeof AVAILABLE_CATEGORIES[number]

export const DEFAULT_CATEGORY: Category = 'Comics'

export interface CategoryMetadata {
  icon?: string
  color: { start: string; badge: string }
  description?: string
}

/** Colors for generated covers */
export const CATEGORY_COLORS: Record<string, { start: string; badge: string }> = {
  Comics: { start: '#FF6B6B', badge: '#FF8787' },
}

export function getCategoryColor(_category?: string | null): { start: string; badge: string } {
  return CATEGORY_COLORS.Comics
}

export function isValidCategory(category: string | null | undefined): category is Category {
  return category === 'Comics'
}

/** Anything comic-like maps to Comics; everything else is not a valid category */
export function normalizeCategory(category: string | null | undefined): Category | null {
  if (!category) return null
  return /comic|taschenbuch|ltb|disney|duck|micky|mickey|manga/i.test(category) ? 'Comics' : null
}
