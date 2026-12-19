// Accent palette for the "Butter & Cobalt" design. Every option is light enough
// for dark ink (--accent-ink) to sit on top of it.
export const ACCENT_COLORS = [
  { name: 'Butter', value: '#FFD45C' },
  { name: 'Cobalt', value: '#7C93FF' },
  { name: 'Pink', value: '#FF8FB8' },
  { name: 'Mint', value: '#7FE0C4' },
  { name: 'Coral', value: '#FF9A76' },
  { name: 'Lilac', value: '#C3A6FF' },
] as const

export const DEFAULT_ACCENT = '#FFD45C'

// Old palette -> nearest new colour, so existing choices carry over
export const LEGACY_ACCENTS: Record<string, string> = {
  '#34C759': '#FFD45C',
  '#FFD60A': '#FFD45C',
  '#007AFF': '#7C93FF',
  '#FF9500': '#FF9A76',
  '#FF3B30': '#FF9A76',
  '#AF52DE': '#C3A6FF',
  '#FF2D55': '#FF8FB8',
  '#5AC8FA': '#7FE0C4',
}

export function normalizeAccent(color?: string | null): string {
  if (!color) return DEFAULT_ACCENT
  const upper = color.toUpperCase()
  if (ACCENT_COLORS.some(c => c.value === upper)) return upper
  return LEGACY_ACCENTS[upper] || DEFAULT_ACCENT
}

export function shiftColor(color: string, percent: number): string {
  const num = parseInt(color.replace('#', ''), 16)
  const amt = Math.round(2.55 * percent)
  const R = Math.max(0, Math.min(255, (num >> 16) + amt))
  const G = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amt))
  const B = Math.max(0, Math.min(255, (num & 0xff) + amt))
  return '#' + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1).toUpperCase()
}

// Hover is a touch lighter: all accents are light, darkening muddies them
export const accentHover = (color: string) => shiftColor(color, 8)
