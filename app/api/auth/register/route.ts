import { NextRequest, NextResponse } from 'next/server'
import { emailWhere, normalizeEmail } from '@/lib/user-email'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import { withRateLimit } from '@/lib/rate-limit-middleware'
import { rateLimitConfigs } from '@/lib/rate-limit'
import { sendWelcomeEmail, sendVerificationEmail } from '@/lib/email'
import { logger } from '@/lib/logger'
import { isBlockedEmailDomain } from '@/lib/blocked-email-domains'

async function registerHandler(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, password, name, humanCheckAnswer } = body

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      )
    }

    const trimmedName = typeof name === 'string' ? name.trim() : ''
    if (!trimmedName) {
      return NextResponse.json(
        { error: 'Name is required' },
        { status: 400 }
      )
    }

    if (String(humanCheckAnswer ?? '').trim() !== '4') {
      return NextResponse.json(
        { error: 'Incorrect answer to bot protection question' },
        { status: 400 }
      )
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: 'Invalid email format' },
        { status: 400 }
      )
    }

    // Block disposable / temporary email domains
    if (isBlockedEmailDomain(email)) {
      return NextResponse.json(
        { error: 'Please use a permanent email address. Temporary email addresses are not allowed.' },
        { status: 400 }
      )
    }

    // Validate password length
    if (typeof password !== 'string' || password.length < 10 || password.length > 200) {
      return NextResponse.json(
        { error: 'Password must be between 10 and 200 characters long' },
        { status: 400 }
      )
    }

    // Check if user already exists
    const existingUser = await prisma.user.findFirst({
      where: emailWhere(email),
    })

    if (existingUser) {
      return NextResponse.json(
        { error: 'User with this email already exists' },
        { status: 409 }
      )
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10)

    // Create user
    const user = await prisma.user.create({
      data: {
        email: normalizeEmail(email),
        password: hashedPassword,
        name: trimmedName,
      },
      select: {
        id: true,
        email: true,
        name: true,
      },
    })

    // Generate verification token
    const verificationToken = crypto.randomBytes(32).toString('hex')
    const tokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours

    // Store verification token in database
    await prisma.verificationToken.create({
      data: {
        identifier: `email-verification:${user.id}`,
        token: verificationToken,
        expires: tokenExpiry,
      },
    })

    // Generate verification link
    const verificationLink = `${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/auth/verify-email?token=${verificationToken}&email=${encodeURIComponent(user.email)}`

    // Send verification email (non-blocking)
    sendVerificationEmail(user.email, verificationLink, user.name || undefined).catch((error) => {
      logger.error('Failed to send verification email:', error)
      // In development, log the link as fallback
      if (process.env.NODE_ENV === 'development') {
        console.log('Verification link (DEV fallback):', verificationLink)
      }
    })

    // Send welcome email (non-blocking, after verification email)
    sendWelcomeEmail(user.email, user.name || undefined).catch((error) => {
      logger.error('Failed to send welcome email:', error)
      // Don't fail registration if email fails
    })

    return NextResponse.json(
      { 
        message: 'User created successfully. Please check your email to verify your account.',
        user 
      },
      { status: 201 }
    )
  } catch (error) {
    logger.error('Error registering user:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export const POST = withRateLimit(registerHandler, rateLimitConfigs.registration)



