// Public profile look. Stored as JSON in User.profileTheme.
// Only preset backdrops are allowed: free CSS let people load any URL on other people's screens.

export interface Backdrop {
  id: string
  name: string
  /** CSS background for the banner area when there is no banner image */
  css: string
  /** Ink colour that reads on top of the backdrop */
  ink: string
}

export const BACKDROPS: Backdrop[] = [
  { id: 'shelf', name: 'Shelf', css: 'radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, var(--accent-color) 30%, transparent) 0%, transparent 55%), var(--bg-tertiary)', ink: 'var(--text-primary)' },
  { id: 'butter', name: 'Butter', css: 'linear-gradient(135deg, #FFD45C 0%, #FF8FB8 100%)', ink: '#1C1D22' },
  { id: 'cobalt', name: 'Cobalt', css: 'linear-gradient(135deg, #7C93FF 0%, #C3A6FF 100%)', ink: '#1C1D22' },
  { id: 'mint', name: 'Mint', css: 'linear-gradient(135deg, #7FE0C4 0%, #7C93FF 100%)', ink: '#1C1D22' },
  { id: 'bubblegum', name: 'Bubblegum', css: 'linear-gradient(135deg, #FF8FB8 0%, #C3A6FF 100%)', ink: '#1C1D22' },
  { id: 'night', name: 'Night', css: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.09) 1px, transparent 0) 0 0 / 16px 16px, linear-gradient(160deg, #23252B 0%, #141519 100%)', ink: '#F4F2EC' },
]

export const MAX_SHOWCASE = 3

/** Favourites on the public profile. code links to the catalogue page; label is what the owner typed or picked. */
export const FAVORITE_KINDS = ['character', 'person', 'story'] as const
export type FavoriteKind = (typeof FAVORITE_KINDS)[number]
export interface Favorite {
  code: string | null
  label: string
}
export type Favorites = Partial<Record<FavoriteKind, Favorite>>
export const FAVORITE_MAX = 80

export interface ProfileTheme {
  backdrop: string
  /** Collection ids shown first on the public profile, in order */
  showcase: string[]
  showStats: boolean
  favorites: Favorites
}

export const DEFAULT_PROFILE_THEME: ProfileTheme = { backdrop: 'shelf', showcase: [], showStats: true, favorites: {} }

function normalizeFavorites(raw: unknown): Favorites {
  const out: Favorites = {}
  if (!raw || typeof raw !== 'object') return out
  for (const kind of FAVORITE_KINDS) {
    const f = (raw as Record<string, any>)[kind]
    if (!f || typeof f !== 'object' || typeof f.label !== 'string') continue
    // Strip angle brackets and control characters; React escapes the rest
    const label = f.label.replace(/[<>\u0000-\u001F\u007F]/g, '').trim().slice(0, FAVORITE_MAX)
    if (!label) continue
    const code = typeof f.code === 'string' && f.code.length > 0 && f.code.length <= 60 ? f.code : null
    out[kind] = { code, label }
  }
  return out
}

export function getBackdrop(id?: string | null): Backdrop {
  return BACKDROPS.find((b) => b.id === id) || BACKDROPS[0]
}

/** Accepts the stored JSON (or an object) and returns a clean theme. Old free-form values fall back to defaults. */
export function normalizeProfileTheme(raw: unknown): ProfileTheme {
  let value: any = raw
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw)
    } catch {
      value = {}
    }
  }
  if (!value || typeof value !== 'object') value = {}
  const showcase = Array.isArray(value.showcase)
    ? Array.from(new Set(value.showcase.filter((id: unknown): id is string => typeof id === 'string' && id.length > 0 && id.length <= 64))).slice(0, MAX_SHOWCASE)
    : []
  return {
    backdrop: BACKDROPS.some((b) => b.id === value.backdrop) ? value.backdrop : DEFAULT_PROFILE_THEME.backdrop,
    showcase: showcase as string[],
    showStats: value.showStats !== false,
    favorites: normalizeFavorites(value.favorites),
  }
}
