// Simple in-memory rate limiter
// For production with high traffic, consider using Redis

interface RateLimitStore {
  [key: string]: {
    count: number
    resetTime: number
  }
}

const store: RateLimitStore = {}

// Clean up expired entries every 5 minutes
setInterval(() => {
  const now = Date.now()
  Object.keys(store).forEach((key) => {
    if (store[key].resetTime < now) {
      delete store[key]
    }
  })
}, 5 * 60 * 1000)

export interface RateLimitOptions {
  windowMs: number // Time window in milliseconds
  maxRequests: number // Maximum requests per window
  name?: string // Bucket name, so different limits don't share one counter
  persistent?: boolean // Store the counter in the database (works across serverless instances)
}

export interface RateLimitResult {
  success: boolean
  remaining: number
  resetTime: number
  retryAfter?: number // Seconds until retry is allowed
}

export function rateLimit(
  identifier: string,
  options: RateLimitOptions
): RateLimitResult {
  const { windowMs, maxRequests } = options
  const now = Date.now()
  const key = options.name ? `${options.name}:${identifier}` : identifier

  // Get or create entry
  let entry = store[key]

  // If entry doesn't exist or has expired, create new one
  if (!entry || entry.resetTime < now) {
    entry = {
      count: 0,
      resetTime: now + windowMs,
    }
    store[key] = entry
  }

  // Increment count
  entry.count++

  // Check if limit exceeded
  if (entry.count > maxRequests) {
    const retryAfter = Math.ceil((entry.resetTime - now) / 1000)
    return {
      success: false,
      remaining: 0,
      resetTime: entry.resetTime,
      retryAfter,
    }
  }

  return {
    success: true,
    remaining: maxRequests - entry.count,
    resetTime: entry.resetTime,
  }
}

/**
 * Rate limit check that uses the database for `persistent` configs, so limits hold
 * across serverless instances. Falls back to the in-memory limiter if the DB fails.
 */
export async function checkRateLimit(
  identifier: string,
  options: RateLimitOptions
): Promise<RateLimitResult> {
  if (!options.persistent) {
    return rateLimit(identifier, options)
  }

  const { windowMs, maxRequests } = options
  const key = options.name ? `${options.name}:${identifier}` : identifier
  const now = new Date()

  try {
    const { prisma } = await import('@/lib/prisma')

    // Occasionally clean up expired buckets
    if (Math.random() < 0.01) {
      prisma.rateLimit.deleteMany({ where: { resetAt: { lt: now } } }).catch(() => {})
    }

    const existing = await prisma.rateLimit.findUnique({ where: { key } })
    let count: number
    let resetAt: Date

    if (!existing || existing.resetAt < now) {
      resetAt = new Date(now.getTime() + windowMs)
      await prisma.rateLimit.upsert({
        where: { key },
        create: { key, count: 1, resetAt },
        update: { count: 1, resetAt },
      })
      count = 1
    } else {
      const updated = await prisma.rateLimit.update({
        where: { key },
        data: { count: { increment: 1 } },
      })
      count = updated.count
      resetAt = updated.resetAt
    }

    const resetTime = resetAt.getTime()
    if (count > maxRequests) {
      return {
        success: false,
        remaining: 0,
        resetTime,
        retryAfter: Math.max(1, Math.ceil((resetTime - now.getTime()) / 1000)),
      }
    }
    return { success: true, remaining: maxRequests - count, resetTime }
  } catch (error) {
    console.error('Persistent rate limit failed, using in-memory fallback:', error)
    return rateLimit(identifier, options)
  }
}

// Helper to get identifier from request (IP address or user ID)
export function getRateLimitIdentifier(request: Request, userId?: string): string {
  // If user is authenticated, use user ID (more accurate)
  if (userId) {
    return `user:${userId}`
  }
  
  // Otherwise, use IP address
  const forwarded = request.headers.get('x-forwarded-for')
  const ip = forwarded ? forwarded.split(',')[0].trim() : 
             request.headers.get('x-real-ip') || 
             'unknown'
  
  return `ip:${ip}`
}

// Predefined rate limit configurations
export const rateLimitConfigs = {
  // Strict limits for authentication endpoints
  auth: {
    name: 'auth',
    persistent: true,
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 5, // 5 requests per 15 minutes
  },
  // Moderate limits for write operations
  write: {
    name: 'write',
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 30, // 30 requests per minute
  },
  // Lenient limits for read operations
  read: {
    name: 'read',
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 100, // 100 requests per minute
  },
  // Very strict for password reset
  passwordReset: {
    name: 'passwordReset',
    persistent: true,
    windowMs: 60 * 60 * 1000, // 1 hour
    maxRequests: 3, // 3 requests per hour
  },
  // Failed + successful credential logins, per email address
  login: {
    name: 'login',
    persistent: true,
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 10,
  },
  // Credential logins per IP address
  loginIp: {
    name: 'login-ip',
    persistent: true,
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 30,
  },
  // Strict for registration (reduces bot / bulk signups)
  registration: {
    name: 'registration',
    persistent: true,
    windowMs: 60 * 60 * 1000, // 1 hour
    maxRequests: 3, // 3 registrations per hour per IP
  },
}

