import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { authOptions } from '@/lib/auth-config'
import { prisma } from '@/lib/prisma'
import { withRateLimit } from '@/lib/rate-limit-middleware'
import { rateLimitConfigs } from '@/lib/rate-limit'
import { logger } from '@/lib/logger'

const MIN_LENGTH = 10

const schema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(MIN_LENGTH).max(200),
})

// POST - change the signed-in user's password; needs the current one
async function changePasswordHandler(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const parsed = schema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { error: `Use a new password with at least ${MIN_LENGTH} characters` },
        { status: 400 }
      )
    }
    const { currentPassword, newPassword } = parsed.data

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { password: true },
    })
    if (!user?.password) {
      return NextResponse.json({ error: 'This account has no password to change' }, { status: 400 })
    }

    const valid = await bcrypt.compare(currentPassword, user.password)
    if (!valid) {
      return NextResponse.json({ error: 'Your current password is not correct' }, { status: 403 })
    }
    if (await bcrypt.compare(newPassword, user.password)) {
      return NextResponse.json({ error: 'Pick a password you have not used here before' }, { status: 400 })
    }

    await prisma.user.update({
      where: { id: session.user.id },
      data: { password: await bcrypt.hash(newPassword, 12) },
    })
    // Any outstanding reset links stop working once the password changes
    await prisma.verificationToken.deleteMany({ where: { identifier: `password-reset:${session.user.id}` } })

    return NextResponse.json({ success: true })
  } catch (error) {
    logger.error('Error changing password:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export const POST = withRateLimit(changePasswordHandler, rateLimitConfigs.auth, async () => {
  const session = await getServerSession(authOptions)
  return session?.user?.id
})
