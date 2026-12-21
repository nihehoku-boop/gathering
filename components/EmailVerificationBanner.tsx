'use client'

import { useI18n } from '@/lib/i18n/client'
import { useSession } from 'next-auth/react'
import { useState, useEffect } from 'react'
import { AlertCircle, Mail, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

export default function EmailVerificationBanner() {
  const T2 = useI18n().messages.misc2
  const { data: session, update } = useSession()
  const [isDismissed, setIsDismissed] = useState(false)
  const [resending, setResending] = useState(false)
  const [resendSuccess, setResendSuccess] = useState(false)

  // Check if email is verified
  const emailVerified = session?.user?.emailVerified
  const isEmailVerified = !!emailVerified

  // Check if banner was dismissed in localStorage
  useEffect(() => {
    if (session?.user?.id) {
      const dismissedKey = `email_verification_dismissed_${session.user.id}`
      const dismissed = localStorage.getItem(dismissedKey) === 'true'
      setIsDismissed(dismissed)
    }
  }, [session?.user?.id])

  // Calculate banner height for navbar offset
  useEffect(() => {
    if (!isEmailVerified && !isDismissed && session?.user) {
      const banner = document.querySelector('[data-email-banner]')
      if (banner) {
        const height = banner.getBoundingClientRect().height
        document.documentElement.style.setProperty('--banner-height', `${height}px`)
      }
    } else {
      document.documentElement.style.setProperty('--banner-height', '0px')
    }
  }, [isEmailVerified, isDismissed, session?.user])

  // Don't show if email is verified or banner is dismissed
  if (isEmailVerified || isDismissed || !session?.user) {
    return null
  }

  const handleDismiss = () => {
    if (session?.user?.id) {
      const dismissedKey = `email_verification_dismissed_${session.user.id}`
      localStorage.setItem(dismissedKey, 'true')
      setIsDismissed(true)
    }
  }

  const handleResendVerification = async () => {
    if (!session?.user?.email) return

    setResending(true)
    setResendSuccess(false)

    try {
      const response = await fetch('/api/auth/verify-email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: session.user.email }),
      })

      const data = await response.json()

      if (response.ok) {
        setResendSuccess(true)
        setTimeout(() => setResendSuccess(false), 5000)
      } else {
        console.error('Failed to send verification email:', data.error)
      }
    } catch (error) {
      console.error('Error sending verification email:', error)
    } finally {
      setResending(false)
    }
  }

  return (
    <div 
      data-email-banner
      className="bg-[color-mix(in_srgb,var(--warning-color)_14%,var(--bg-primary))] border-b border-[color-mix(in_srgb,var(--warning-color)_45%,transparent)] px-4 sm:px-6 py-3 fixed top-0 left-0 right-0 z-[60] lg:left-64"
    >
      <div className="container mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <AlertCircle className="h-5 w-5 text-[var(--warning-color)] flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-[var(--warning-color)]">
              {T2.verifyTitle}
            </p>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {T2.verifyBody}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <Button
            onClick={handleResendVerification}
            disabled={resending || resendSuccess}
            size="sm"
            variant="outline"
            className="border-[var(--warning-color)] text-[var(--warning-color)] hover:bg-[var(--bg-secondary)] text-xs sm:text-sm"
          >
            {resending ? (
              <>
                <Mail className="mr-1.5 h-3 w-3 animate-pulse" />
                Sending...
              </>
            ) : resendSuccess ? (
              <>
                <Mail className="mr-1.5 h-3 w-3" />
                Sent!
              </>
            ) : (
              <>
                <Mail className="mr-1.5 h-3 w-3" />
                Resend
              </>
            )}
          </Button>
          <Button
            onClick={handleDismiss}
            size="sm"
            variant="ghost"
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-1 h-8 w-8"
            aria-label="Dismiss"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}

