import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-config'
import { prisma } from '@/lib/prisma'

/**
 * Pins one collection as the owner's main collection, or unpins it.
 * Only one collection is pinned at a time: pinning one unpins the others.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = session.user.id
  const { id } = await params
  const body = await request.json().catch(() => ({}))
  if (typeof body.pinned !== 'boolean') return NextResponse.json({ error: 'pinned must be true or false' }, { status: 400 })

  const own = await prisma.collection.findFirst({ where: { id, userId }, select: { id: true } })
  if (!own) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  if (body.pinned) {
    await prisma.$transaction([
      prisma.collection.updateMany({ where: { userId, isPinned: true, NOT: { id } }, data: { isPinned: false } }),
      prisma.collection.update({ where: { id }, data: { isPinned: true } }),
    ])
  } else {
    await prisma.collection.update({ where: { id }, data: { isPinned: false } })
  }
  return NextResponse.json({ isPinned: body.pinned })
}
