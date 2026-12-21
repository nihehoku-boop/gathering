'use client'

import { useI18n } from '@/lib/i18n/client'
import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import LogoIcon from '@/components/LogoIcon'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { CheckCircle2, XCircle, Loader2, Mail } from 'lucide-react'

function VerifyEmailContent() {
  const A = useI18n().messages.authVerify
  const router = useRouter()
  const searchParams = useSearchParams()
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [message, setMessage] = useState('')
  const [resending, setResending] = useState(false)

  useEffect(() => {
    const token = searchParams.get('token')
    const email = searchParams.get('email')

    if (!token || !email) {
      setStatus('error')
      setMessage('Invalid verification link. Please check your email and try again.')
      return
    }

    // Verify email
    verifyEmail(token, email)
  }, [searchParams])

  const verifyEmail = async (token: string, email: string) => {
    try {
      const response = await fetch('/api/auth/verify-email/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token, email }),
      })

      const data = await response.json()

      if (response.ok) {
        setStatus('success')
        setMessage(data.message || A.verifiedMsg)
        // Redirect to home after 2 seconds
        setTimeout(() => {
          router.push('/')
        }, 2000)
      } else {
        setStatus('error')
        setMessage(data.error || A.failed)
      }
    } catch (error) {
      setStatus('error')
      setMessage('An error occurred. Please try again.')
    }
  }

  const resendVerificationEmail = async () => {
    setResending(true)
    try {
      const response = await fetch('/api/auth/verify-email/send', {
        method: 'POST',
      })

      const data = await response.json()

      if (response.ok) {
        setMessage('Verification email sent! Please check your inbox.')
      } else {
        setMessage(data.error || A.sendFailed)
      }
    } catch (error) {
      setMessage('An error occurred. Please try again.')
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="relative z-10 min-h-screen flex flex-col items-center justify-center gap-7 px-4 py-10">
      <Link href="/" className="flex items-center gap-2.5 text-[var(--text-primary)]" aria-label={A.home}>
          <LogoIcon width={36} height={36} />
          <span className="text-xl font-extrabold tracking-[-0.02em]">Colletro</span>
        </Link>
        <Card className="w-full max-w-md bg-[var(--bg-secondary)] border-[var(--border-color)]">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            {status === 'loading' && (
              <Loader2 className="h-12 w-12 text-[var(--accent-text)] animate-spin" />
            )}
            {status === 'success' && (
              <CheckCircle2 className="h-12 w-12 text-[var(--accent-text)]" />
            )}
            {status === 'error' && (
              <XCircle className="h-12 w-12 text-[var(--danger-color)]" />
            )}
          </div>
          <CardTitle className="text-[var(--text-primary)]">
            {status === 'loading' && A.verifying}
            {status === 'success' && A.verified}
            {status === 'error' && A.failedTitle}
          </CardTitle>
          <CardDescription className="text-[var(--text-secondary)]">
            {status === 'loading' && A.wait}
            {status === 'success' && A.success}
            {status === 'error' && A.error}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {message && (
            <p className={`text-sm text-center ${
              status === 'success' ? 'text-[var(--accent-text)]' : 
              status === 'error' ? 'text-[var(--danger-color)]' : 
              'text-[var(--text-secondary)]'
            }`}>
              {message}
            </p>
          )}

          {status === 'error' && (
            <div className="space-y-3">
              <Button
                onClick={resendVerificationEmail}
                disabled={resending}
                className="w-full bg-[var(--accent-color)] hover:bg-[var(--accent-color-hover)] text-[var(--accent-ink)]"
              >
                {resending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {A.sending}
                  </>
                ) : (
                  <>
                    <Mail className="mr-2 h-4 w-4" />
                    {A.resend}
                  </>
                )}
              </Button>
              <Link href="/auth/signin" className="block">
                <Button
                  variant="outline"
                  className="w-full border-[var(--border-hover)] text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]"
                >
                  {A.back}
                </Button>
              </Link>
            </div>
          )}

          {status === 'success' && (
            <p className="text-sm text-center text-[var(--text-secondary)]">
              {A.redirecting}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default function VerifyEmailPage() {
  const A = useI18n().messages.authVerify
  return (
    <Suspense fallback={
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center gap-7 px-4 py-10">
        <Link href="/" className="flex items-center gap-2.5 text-[var(--text-primary)]" aria-label={A.home}>
          <LogoIcon width={36} height={36} />
          <span className="text-xl font-extrabold tracking-[-0.02em]">Colletro</span>
        </Link>
        <Card className="w-full max-w-md bg-[var(--bg-secondary)] border-[var(--border-color)]">
          <CardHeader className="text-center">
            <Loader2 className="h-12 w-12 text-[var(--accent-text)] animate-spin mx-auto mb-4" />
            <CardTitle className="text-[var(--text-primary)]">{A.loading}</CardTitle>
          </CardHeader>
        </Card>
      </div>
    }>
      <VerifyEmailContent />
    </Suspense>
  )
}

