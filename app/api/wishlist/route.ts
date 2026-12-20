import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from "@/lib/auth-config"
import { prisma } from '@/lib/prisma'
import { randomBytes } from 'crypto'
import { withRateLimit } from '@/lib/rate-limit-middleware'
import { rateLimitConfigs } from '@/lib/rate-limit'
import { logger } from '@/lib/logger'
import { autoWishlistEntries, mergeWishlist } from '@/lib/wishlist-auto'

// GET - Get user's wishlist
async function getWishlistHandler(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const wishlist = await prisma.wishlist.findFirst({
      where: { userId: session.user.id },
      include: {
        items: {
          orderBy: { createdAt: 'desc' },
        },
      },
    })

    if (!wishlist) {
      // Create default wishlist if none exists
      const shareToken = randomBytes(16).toString('hex')
      const newWishlist = await prisma.wishlist.create({
        data: {
          userId: session.user.id,
          shareToken,
        },
        include: {
          items: true,
        },
      })
      return NextResponse.json({ ...newWishlist, items: await autoWishlistEntries(session.user.id) })
    }

    // Missing items of collections with automatic wishlist come along, read fresh
    return NextResponse.json({ ...wishlist, items: mergeWishlist(wishlist.items, await autoWishlistEntries(session.user.id)) })
  } catch (error) {
    logger.error('Error fetching wishlist:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST - Create or update wishlist
async function updateWishlistHandler(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { name, description, isPublic } = body

    // Check if wishlist exists
    let wishlist = await prisma.wishlist.findFirst({
      where: { userId: session.user.id },
    })

    if (wishlist) {
      // Update existing wishlist
      const updateData: any = {
        name: name || wishlist.name,
        description: description !== undefined ? description : wishlist.description,
        isPublic: isPublic !== undefined ? isPublic : wishlist.isPublic,
      }
      
      // Generate shareToken if making public and token doesn't exist
      if (updateData.isPublic && !wishlist.shareToken) {
        updateData.shareToken = randomBytes(16).toString('hex')
      }
      
      wishlist = await prisma.wishlist.update({
        where: { id: wishlist.id },
        data: updateData,
        include: {
          items: {
            orderBy: { createdAt: 'desc' },
          },
        },
      })
    } else {
      // Create new wishlist
      const shareToken = randomBytes(16).toString('hex')
      wishlist = await prisma.wishlist.create({
        data: {
          userId: session.user.id,
          name: name || 'My Wishlist',
          description,
          isPublic: isPublic || false,
          shareToken,
        },
        include: {
          items: {
            orderBy: { createdAt: 'desc' },
          },
        },
      })
    }

    return NextResponse.json(wishlist)
  } catch (error) {
    logger.error('Error creating/updating wishlist:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export const GET = withRateLimit(
  getWishlistHandler,
  rateLimitConfigs.read,
  async (request) => {
    const session = await getServerSession(authOptions)
    return session?.user?.id
  }
)

export const POST = withRateLimit(
  updateWishlistHandler,
  rateLimitConfigs.write,
  async (request) => {
    const session = await getServerSession(authOptions)
    return session?.user?.id
  }
)

