import { NextAuthOptions } from 'next-auth'
import { emailWhere } from '@/lib/user-email'
import CredentialsProvider from 'next-auth/providers/credentials'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { createHash } from 'crypto'
import { checkRateLimit, rateLimitConfigs } from '@/lib/rate-limit'

/** How often a signed-in session is checked against the database */
const SESSION_CHECK_MS = 5 * 60 * 1000

/** Short fingerprint of the stored password hash; changes whenever the password does */
function passwordFingerprint(hash: string | null | undefined) {
  return createHash('sha256').update(`${hash ?? ''}|${process.env.NEXTAUTH_SECRET ?? ''}`).digest('hex').slice(0, 16)
}

// bcrypt hash of a random string, only used to spend the same time on unknown addresses
const DUMMY_HASH = '$2b$10$HAbgpA57oCOAOKCB0rZjjOeOQTahCrS7XGkQbaBu1POaaIjm4u9UO'

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) {
          return null
        }

        // Brute-force protection: limit attempts per email address and per IP
        const email = credentials.email.trim().toLowerCase()
        const headers = (req?.headers || {}) as Record<string, string | string[] | undefined>
        const forwarded = headers['x-forwarded-for']
        const forwardedValue = Array.isArray(forwarded) ? forwarded[0] : forwarded
        const realIp = headers['x-real-ip']
        const ip =
          forwardedValue?.split(',')[0]?.trim() ||
          (Array.isArray(realIp) ? realIp[0] : realIp) ||
          'unknown'

        const [byEmail, byIp] = await Promise.all([
          checkRateLimit(`email:${email}`, rateLimitConfigs.login),
          checkRateLimit(`ip:${ip}`, rateLimitConfigs.loginIp),
        ])
        if (!byEmail.success || !byIp.success) {
          throw new Error('TooManyAttempts')
        }

        const user = await prisma.user.findFirst({
          where: emailWhere(credentials.email),
          select: {
            id: true,
            email: true,
            name: true,
            image: true,
            password: true,
            emailVerified: true,
            isAdmin: true,
          },
        })

        if (!user || !user.password) {
          // Same work as a real check, so the response time doesn't reveal which addresses have an account
          await bcrypt.compare(credentials.password, DUMMY_HASH)
          return null
        }

        const isValid = await bcrypt.compare(credentials.password, user.password)

        if (!isValid) {
          return null
        }

        // Require email verification to sign in (reduces bot / throwaway accounts)
        // Admins can sign in without verification (e.g. existing admin accounts)
        if (!user.emailVerified && !user.isAdmin) {
          throw new Error('EmailNotVerified')
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
        }
      },
    }),
  ],
  pages: {
    signIn: '/auth/signin',
    signOut: '/auth/signin',
    error: '/auth/signin',
  },
  callbacks: {
    async jwt({ token, user, trigger }) {
      // Sessions end when the password changes or the account is gone. A JWT cannot be
      // revoked, so every few minutes we compare a fingerprint of the password hash.
      // Throwing here makes NextAuth clear the session cookie: the visitor is signed out.
      if (user?.id) {
        const row = await prisma.user.findUnique({ where: { id: user.id }, select: { password: true } }).catch(() => null)
        token.pwv = passwordFingerprint(row?.password)
        token.checkedAt = Date.now()
      } else if (token.id && Date.now() - ((token.checkedAt as number) || 0) > SESSION_CHECK_MS) {
        const row = await prisma.user
          .findUnique({ where: { id: token.id as string }, select: { password: true, isAdmin: true } })
          .catch(() => undefined) // database hiccup: keep the session, check again next time
        if (row === null) throw new Error('SESSION_REVOKED: account deleted')
        if (row) {
          const fp = passwordFingerprint(row.password)
          // Sessions from before this check have no fingerprint yet: adopt it instead of signing everyone out
          if (token.pwv && token.pwv !== fp) throw new Error('SESSION_REVOKED: password changed')
          token.pwv = fp
          token.isAdmin = row.isAdmin || false
          token.checkedAt = Date.now()
        }
      }
      try {
        if (trigger === 'update' && token.id && !user) {
          // Profile or settings changed: reload the shown fields from the database.
          // Values sent by the client with update() are ignored on purpose.
          const fresh = await prisma.user.findUnique({
            where: { id: token.id as string },
            select: { name: true, image: true, badge: true, accentColor: true },
          })
          if (fresh) {
            token.name = fresh.name
            token.picture = fresh.image
            token.badge = fresh.badge || null
            token.accentColor = fresh.accentColor || '#FFD45C'
          }
          return token
        }
        if (user) {
          // Only query database when user first logs in (user object is only present on initial login)
          // This prevents querying the database on every request
          token.id = user.id
          try {
            const dbUser = await prisma.user.findUnique({
              where: { id: user.id },
              select: { isAdmin: true, isVerified: true, badge: true, accentColor: true, emailVerified: true },
            })
            token.isAdmin = dbUser?.isAdmin || false
            token.isVerified = dbUser?.isVerified || false
            token.badge = dbUser?.badge || null
            token.accentColor = dbUser?.accentColor || '#34C759'
            token.emailVerified = dbUser?.emailVerified || null
            
            // Log only in development to verify it's working
            if (process.env.NODE_ENV === 'development') {
              console.log('[JWT] Database query on login - this is expected')
            }
          } catch (error) {
            console.error('Error fetching admin status in JWT callback:', error)
            token.isAdmin = false
            token.isVerified = false
            token.badge = null
            token.accentColor = '#34C759'
            token.emailVerified = null
          }
        } else {
          // User object is NOT present - this means it's a subsequent request
          // We use cached values from the token, NO database query
          // This is the optimization that prevents unnecessary queries
          if (process.env.NODE_ENV === 'development') {
            console.log('[JWT] Using cached token values - NO database query (this is correct)')
          }
        }
        // Don't query database on every request - use cached values from token
        // Admin status changes are rare, so we cache it in the JWT token
        // If admin status needs to be updated, user should re-login or we can add a refresh endpoint
      } catch (error) {
        console.error('Error in JWT callback:', error)
      }
      return token
    },
    async session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string
        session.user.isAdmin = (token.isAdmin as boolean) || false
        session.user.isVerified = (token.isVerified as boolean) || false
        session.user.badge = (token.badge as string | null) || null
        session.user.accentColor = (token.accentColor as string) || '#34C759'
        session.user.emailVerified = token.emailVerified as Date | null | undefined
      }
      return session
    },
  },
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
    updateAge: 24 * 60 * 60, // 24 hours - session is updated if accessed within this time
  },
  secret: process.env.NEXTAUTH_SECRET,
}

