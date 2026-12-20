// Achievements: milestones of a Disney comic collection, checked against
// what the collector owns and the Inducks data behind it.

/** The number an achievement is measured by; computed in achievement-checker */
export type AchievementMetric =
  | 'owned' // issues marked as owned
  | 'complete' // collections owned in full
  | 'started' // collections with at least one owned issue
  | 'ltb100' // LTB 1–100 owned
  | 'stories' // different stories on the shelf
  | 'pages' // pages of those stories
  | 'artists' // different artists
  | 'barks' // stories by Carl Barks
  | 'rosa' // stories by Don Rosa
  | 'decades' // decades with at least one issue
  | 'variants' // cover variants chosen
  | 'days' // days since sign-up

export interface Achievement {
  id: string
  name: string
  nameDe: string
  description: string
  descriptionDe: string
  badge: string
  category: 'collection' | 'series' | 'stories' | 'people' | 'special'
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'
  metric: AchievementMetric
  goal: number
}

const a = (
  id: string,
  badge: string,
  category: Achievement['category'],
  rarity: Achievement['rarity'],
  metric: AchievementMetric,
  goal: number,
  name: string,
  nameDe: string,
  description: string,
  descriptionDe: string
): Achievement => ({ id, badge, category, rarity, metric, goal, name, nameDe, description, descriptionDe })

export const ACHIEVEMENTS: Achievement[] = [
  // Your shelf
  a('ten_owned', '✅', 'collection', 'common', 'owned', 10, 'First Steps', 'Erste Schritte', 'Own 10 issues', 'Besitze 10 Hefte'),
  a('fifty_owned', '📝', 'collection', 'common', 'owned', 50, 'Building Up', 'Es wird mehr', 'Own 50 issues', 'Besitze 50 Hefte'),
  a('hundred_owned', '💎', 'collection', 'uncommon', 'owned', 100, 'Centurion', 'Hunderter', 'Own 100 issues', 'Besitze 100 Hefte'),
  a('five_hundred_owned', '💍', 'collection', 'rare', 'owned', 500, 'Full Shelves', 'Volle Regale', 'Own 500 issues', 'Besitze 500 Hefte'),
  a('thousand_owned', '🎖️', 'collection', 'epic', 'owned', 1000, 'Money Bin', 'Geldspeicher', 'Own 1,000 issues', 'Besitze 1.000 Hefte'),
  a('five_thousand_owned', '⚡', 'collection', 'legendary', 'owned', 5000, 'Duckburg Library', 'Entenhausener Bibliothek', 'Own 5,000 issues', 'Besitze 5.000 Hefte'),

  // Series
  a('ten_series', '🧭', 'series', 'uncommon', 'started', 10, 'Explorer', 'Entdecker', 'Own issues from 10 collections', 'Besitze Hefte aus 10 Sammlungen'),
  a('first_complete', '🎉', 'series', 'uncommon', 'complete', 1, 'Completionist', 'Komplett!', 'Own a collection in full', 'Besitze eine Sammlung vollständig'),
  a('five_complete', '✨', 'series', 'epic', 'complete', 5, 'Perfectionist', 'Perfektionist', 'Own 5 collections in full', 'Besitze 5 Sammlungen vollständig'),
  a('ltb_run_100', '📚', 'series', 'epic', 'ltb100', 100, 'The First Hundred', 'Die ersten Hundert', 'Own LTB 1 to 100, every one', 'Besitze LTB 1 bis 100 lückenlos'),

  // Stories
  a('stories_100', '📖', 'stories', 'common', 'stories', 100, 'Bookworm', 'Leseratte', '100 different stories on your shelf', '100 verschiedene Geschichten im Regal'),
  a('stories_1000', '🦆', 'stories', 'rare', 'stories', 1000, 'Story Hoard', 'Geschichtenhort', '1,000 different stories on your shelf', '1.000 verschiedene Geschichten im Regal'),
  a('pages_10000', '📜', 'stories', 'rare', 'pages', 10000, 'Ten Thousand Pages', 'Zehntausend Seiten', '10,000 pages of stories', '10.000 Seiten Geschichten'),
  a('artists_25', '🎨', 'stories', 'uncommon', 'artists', 25, 'Many Hands', 'Viele Federn', 'Stories by 25 different artists', 'Geschichten von 25 verschiedenen Zeichnern'),

  // People
  a('barks_10', '🎩', 'people', 'common', 'barks', 10, 'Barks Reader', 'Barks-Leser', '10 stories by Carl Barks', '10 Geschichten von Carl Barks'),
  a('barks_50', '🏔️', 'people', 'rare', 'barks', 50, 'Barks Fan', 'Barks-Fan', '50 stories by Carl Barks', '50 Geschichten von Carl Barks'),
  a('barks_100', '👑', 'people', 'legendary', 'barks', 100, 'The Good Duck Artist', 'Der gute Entenzeichner', '100 stories by Carl Barks', '100 Geschichten von Carl Barks'),
  a('rosa_10', '🌵', 'people', 'uncommon', 'rosa', 10, 'Rosa Reader', 'Rosa-Leser', '10 stories by Don Rosa', '10 Geschichten von Don Rosa'),
  a('rosa_25', '🪙', 'people', 'rare', 'rosa', 25, 'Rosa Fan', 'Rosa-Fan', '25 stories by Don Rosa', '25 Geschichten von Don Rosa'),
  a('rosa_50', '🏆', 'people', 'legendary', 'rosa', 50, 'Life and Times', 'Sein Leben, seine Milliarden', '50 stories by Don Rosa', '50 Geschichten von Don Rosa'),

  // Special
  a('decades_5', '⏳', 'special', 'rare', 'decades', 5, 'Time Traveller', 'Zeitreisender', 'Issues from 5 different decades', 'Hefte aus 5 verschiedenen Jahrzehnten'),
  a('variant_hunter', '🔍', 'special', 'uncommon', 'variants', 5, 'Variant Hunter', 'Variantenjäger', 'Choose the cover variant for 5 issues', 'Wähle bei 5 Heften die Cover-Variante'),
  a('veteran', '🎖️', 'special', 'epic', 'days', 182, 'Veteran Collector', 'Alter Hase', 'Collect on Colletro for 6 months', 'Sammle seit 6 Monaten auf Colletro'),
  a('dedicated', '💎', 'special', 'legendary', 'days', 365, 'Dedicated', 'Treue Seele', 'Collect on Colletro for a year', 'Sammle seit einem Jahr auf Colletro'),
]

/**
 * Achievements that no longer exist. Collectors keep them, and a badge
 * picked from one keeps showing, but they no longer count.
 */
const LEGACY_BADGES: Record<string, [string, string]> = {
  first_collection: ['🎯', 'Getting Started'], five_collections: ['📚', 'Collector'], ten_collections: ['📖', 'Bibliophile'], twenty_five_collections: ['📚', 'Archivist'], fifty_collections: ['🏛️', 'Curator'], hundred_collections: ['👑', 'Master Collector'], ten_items: ['📦', 'Small Collection'], fifty_items: ['📊', 'Growing Collection'], hundred_items: ['💯', 'Century Club'], five_hundred_items: ['📈', 'Half a Thousand'], thousand_items: ['🌟', 'Millennium'], five_thousand_items: ['🏆', 'Ultimate Collector'], ten_complete: ['🏅', 'Master Completer'], twenty_complete: ['💫', 'Ultimate Perfectionist'], fifty_percent: ['📊', 'Halfway There'], seventy_five_percent: ['📈', 'Almost There'], ninety_percent: ['🎯', 'So Close'], overall_fifty: ['🌟', 'Half Master'], overall_seventy_five: ['💫', 'Three Quarters'], overall_ninety: ['✨', 'Near Perfect'], three_categories: ['🌈', 'Diverse Collector'], five_categories: ['🎨', 'Eclectic Tastes'], ten_categories: ['🎭', 'Renaissance Collector'], all_tags: ['🏷️', 'Tag Master'], first_recommended: ['⭐', 'Community Member'], five_recommended: ['🌟', 'Community Enthusiast'], ten_recommended: ['💫', 'Community Champion'], sync_collection: ['🔄', 'Staying Updated'], public_profile: ['🌐', 'Going Public'], top_ten: ['🥇', 'Top Ten'], top_three: ['🏆', 'Podium Finish'], number_one: ['👑', 'Champion'], bulk_import: ['⚡', 'Efficient Collector'], hundred_bulk: ['📦', 'Bulk Master'], cover_images: ['🖼️', 'Visual Collector'], all_covers: ['🎨', 'Picture Perfect'], item_images: ['📸', 'Detail Oriented'], notes_master: ['📝', 'Note Taker'], rating_master: ['⭐', 'Critic'], log_dates: ['📅', 'Historian'], early_adopter: ['🚀', 'Early Adopter'],
}

export function getAchievementById(id: string): Achievement | undefined {
  return ACHIEVEMENTS.find((x) => x.id === id)
}

/** Emoji and name of an achievement badge, old achievements included */
export function achievementBadge(id: string): { emoji: string; name: string } | null {
  const current = getAchievementById(id)
  if (current) return { emoji: current.badge, name: current.name }
  const legacy = LEGACY_BADGES[id]
  return legacy ? { emoji: legacy[0], name: legacy[1] } : null
}

/** Only the achievements that still exist */
export function currentAchievements(ids: string[]): string[] {
  return ids.filter((id) => ACHIEVEMENTS.some((x) => x.id === id))
}

export const localName = (x: Achievement, locale: string) => (locale === 'de' ? x.nameDe : x.name)
export const localDescription = (x: Achievement, locale: string) => (locale === 'de' ? x.descriptionDe : x.description)

export function getRarityColor(rarity: Achievement['rarity']): string {
  switch (rarity) {
    case 'common': return '#969696'
    case 'uncommon': return '#34C759'
    case 'rare': return '#007AFF'
    case 'epic': return '#AF52DE'
    case 'legendary': return '#FFD60A'
    default: return '#969696'
  }
}

export function parseAchievements(achievementsJson: string): string[] {
  try {
    const parsed = JSON.parse(achievementsJson)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function stringifyAchievements(achievements: string[]): string {
  return JSON.stringify(achievements)
}
