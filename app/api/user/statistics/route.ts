import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { collectorProfile } from '@/lib/collector-stats'

/** The signed-in collector's statistics, the same numbers the statistics page shows */
export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    return NextResponse.json(await collectorProfile(session.user.id))
  } catch (error) {
    console.error('Error building statistics:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
