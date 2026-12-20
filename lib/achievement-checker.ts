import { prisma } from '@/lib/prisma'
import { ACHIEVEMENTS, parseAchievements, stringifyAchievements, type AchievementMetric } from '@/lib/achievements'
import { collectorProfile } from '@/lib/collector-stats'

export type AchievementMetrics = Partial<Record<AchievementMetric, number>>

/** Adds every achievement whose goal is met; returns the newly unlocked ids */
async function unlockMet(userId: string, metrics: AchievementMetrics): Promise<string[]> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { achievements: true } })
  if (!user) return []
  const have = parseAchievements(user.achievements || '[]')
  const fresh = ACHIEVEMENTS.filter((x) => !have.includes(x.id) && (metrics[x.metric] ?? -1) >= x.goal).map((x) => x.id)
  if (fresh.length) await prisma.user.update({ where: { id: userId }, data: { achievements: stringifyAchievements([...have, ...fresh]) } })
  return fresh
}

/** Unlocks one achievement by id */
export async function unlockAchievement(userId: string, achievementId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { achievements: true } })
  if (!user) return false
  const have = parseAchievements(user.achievements || '[]')
  if (have.includes(achievementId)) return false
  await prisma.user.update({ where: { id: userId }, data: { achievements: stringifyAchievements([...have, achievementId]) } })
  return true
}

/** The cheap numbers: owned issues and complete collections, two small queries */
async function quickMetrics(userId: string): Promise<AchievementMetrics> {
  const collections = (await prisma.collection.findMany({
    where: { userId },
    select: { id: true, _count: { select: { items: true } } },
  })) as { id: string; _count: { items: number } }[]
  const ownedBy = (await prisma.item.groupBy({
    by: ['collectionId'],
    where: { isOwned: true, collection: { userId } },
    _count: { _all: true },
  })) as { collectionId: string; _count: { _all: number } }[]
  const ownedOf = new Map(ownedBy.map((g) => [g.collectionId, g._count._all]))
  return {
    owned: ownedBy.reduce((n, g) => n + g._count._all, 0),
    complete: collections.filter((c) => c._count.items > 0 && ownedOf.get(c.id) === c._count.items).length,
    started: ownedBy.filter((g) => g._count._all > 0).length,
  }
}

/** Every number, the story-based ones from Inducks; about a second for a big collection */
export async function achievementMetrics(userId: string): Promise<AchievementMetrics> {
  const p = await collectorProfile(userId)
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true } })
  return {
    owned: p.ownedItems,
    complete: p.completeSeries,
    started: p.startedSeries,
    ltb100: p.ltbFirstHundred,
    stories: p.stories,
    pages: p.pages,
    artists: p.artistCount,
    barks: p.storiesBy.CB ?? 0,
    rosa: p.storiesBy.DR ?? 0,
    decades: p.decades.length,
    variants: p.variantsChosen,
    days: user ? Math.floor((Date.now() - user.createdAt.getTime()) / 86_400_000) : 0,
  }
}

async function quickCheck(userId: string): Promise<string[]> {
  try {
    return await unlockMet(userId, await quickMetrics(userId))
  } catch (error) {
    console.error('[Achievements] Quick check failed:', error)
    return []
  }
}

/** After a collection changes: the cheap checks only */
export const checkCollectionAchievements = quickCheck

/** After items change: the cheap checks only */
export const checkItemAchievements = quickCheck

/** Lists shared with the community no longer earn achievements */
export async function checkCommunityCollectionAchievements(_userId: string): Promise<string[]> {
  return []
}

/** Everything, including the story-based achievements; runs when the achievements page opens */
export async function checkAllAchievements(userId: string): Promise<string[]> {
  return unlockMet(userId, await achievementMetrics(userId))
}

/** Full check that also returns the numbers, for the progress bars */
export async function checkWithProgress(userId: string): Promise<{ newlyUnlocked: string[]; metrics: AchievementMetrics }> {
  const metrics = await achievementMetrics(userId)
  return { newlyUnlocked: await unlockMet(userId, metrics), metrics }
}
