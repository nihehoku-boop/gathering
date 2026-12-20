import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from "@/lib/auth-config"
import { prisma } from '@/lib/prisma'
import { sanitizeText } from '@/lib/sanitize'

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { description } = body
    const kind = body.kind === 'idea' ? 'Idee' : 'Fehler'
    const page = typeof body.page === 'string' ? body.page.slice(0, 200) : ''

    if (!description || typeof description !== 'string' || !description.trim()) {
      return NextResponse.json({ error: 'Description is required' }, { status: 400 })
    }

    // Sanitize description to prevent XSS and injection attacks, 5000 characters at most
    const text = sanitizeText(description, 5000)
    if (!text) {
      return NextResponse.json({ error: 'Description cannot be empty after sanitization' }, { status: 400 })
    }
    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ')
    const entry = `[${kind}] ${stamp}${page ? ` · ${sanitizeText(page, 200)}` : ''}\n${text}`

    // Create bug report - store in a special system collection
    // First, find or create a system collection for bug reports
    // Get the first admin user to use as the "owner" of the system collection
    const adminUser = await prisma.user.findFirst({
      where: { isAdmin: true },
      select: { id: true },
    })

    if (!adminUser) {
      return NextResponse.json(
        { error: 'System error: No admin user found' },
        { status: 500 }
      )
    }

    let bugReportCollection = await prisma.communityCollection.findFirst({
      where: {
        name: 'System: Bug Reports',
        userId: adminUser.id,
      },
    })

    // If no system collection exists, create a placeholder one
    if (!bugReportCollection) {
      bugReportCollection = await prisma.communityCollection.create({
        data: {
          name: 'System: Bug Reports',
          description: 'Internal collection for storing bug reports and feature requests',
          userId: adminUser.id,
          isHidden: true, // Hide from public view
        },
      })
    }

    // One report row per user and collection (unique constraint). A new
    // message goes on top of the user's existing report and reopens it, so
    // nothing sent earlier is lost and nothing is deleted.
    const existing = await prisma.contentReport.findFirst({
      where: { communityCollectionId: bugReportCollection.id, reporterId: session.user.id },
      select: { id: true, description: true },
    })
    const report = existing
      ? await prisma.contentReport.update({
          where: { id: existing.id },
          data: { description: `${entry}\n\n────────\n\n${existing.description ?? ''}`.slice(0, 50000), status: 'pending' },
          select: { id: true },
        })
      : await prisma.contentReport.create({
          data: {
            reason: 'Bug Report / Feature Request',
            description: entry,
            reporterId: session.user.id,
            communityCollectionId: bugReportCollection.id,
            status: 'pending',
          },
          select: { id: true },
        })

    return NextResponse.json({ success: true, id: report.id }, { status: 201 })
  } catch (error) {
    console.error('Error creating bug report:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

