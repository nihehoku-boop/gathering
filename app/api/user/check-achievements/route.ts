import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { prisma } from '@/lib/prisma'
import { checkWithProgress } from '@/lib/achievement-checker'
import { parseAchievements } from '@/lib/achievements'

/** Unlocks what was earned and returns the unlocked ids with the numbers behind them */
export async function POST() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const { newlyUnlocked, metrics } = await checkWithProgress(session.user.id)
    const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { achievements: true } })
    return NextResponse.json({
      success: true,
      newlyUnlockedAchievements: newlyUnlocked,
      count: newlyUnlocked.length,
      achievements: parseAchievements(user?.achievements || '[]'),
      metrics,
    })
  } catch (error) {
    console.error('Error checking achievements:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
