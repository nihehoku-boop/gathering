import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { withRateLimit } from '@/lib/rate-limit-middleware'
import { rateLimitConfigs } from '@/lib/rate-limit'
import { logger } from '@/lib/logger'
import { requireAdmin } from '@/lib/admin-guard'

async function getReportsHandler(request: NextRequest) {
  try {
    const auth = await requireAdmin()
    if ('response' in auth) return auth.response

    const url = new URL(request.url)
    const status = url.searchParams.get('status') || 'pending'
    const page = parseInt(url.searchParams.get('page') || '1')
    const limit = parseInt(url.searchParams.get('limit') || '20')
    const skip = (page - 1) * limit

    // Build where clause
    const where: any = {}
    if (status !== 'all') {
      where.status = status
    }

    // Get reports with related data
    const [reports, totalCount] = await Promise.all([
      prisma.contentReport.findMany({
        where,
        include: {
          communityCollection: {
            select: {
              id: true,
              name: true,
              description: true,
              coverImage: true,
              userId: true,
              isHidden: true,
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  image: true,
                },
              },
              items: {
                select: {
                  id: true,
                  name: true,
                  number: true,
                  notes: true,
                  image: true,
                  customFields: true,
                },
                orderBy: [
                  { number: 'asc' },
                  { name: 'asc' },
                ],
              },
            },
          },
          reporter: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.contentReport.count({ where }),
    ])

    return NextResponse.json({
      reports,
      pagination: {
        page,
        limit,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    })
  } catch (error) {
    logger.error('Error fetching reports:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export const GET = withRateLimit(getReportsHandler, rateLimitConfigs.read)

