'use client'

import { useI18n } from '@/lib/i18n/client'
import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Lock, AlertCircle, CheckCircle } from 'lucide-react'
import Link from 'next/link'
import LogoIcon from '@/components/LogoIcon'

function ResetPasswordForm() {
  const A = useI18n().messages.authReset
  const router = useRouter()
  const searchParams = useSearchParams()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [token, setToken] = useState('')
  const [email, setEmail] = useState('')

  useEffect(() => {
    const tokenParam = searchParams.get('token')
    const emailParam = searchParams.get('email')
    
    if (tokenParam && emailParam) {
      setToken(tokenParam)
      setEmail(emailParam)
    } else {
      setError('Invalid reset link. Please request a new password reset.')
    }
  }, [searchParams])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    if (password !== confirmPassword) {
      setError(A.mismatch)
      setLoading(false)
      return
    }

    if (password.length < 10) {
      setError('Password must be at least 10 characters long')
      setLoading(false)
      return
    }

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, email, password }),
      })

      const data = await res.json()

      if (res.ok) {
        setSuccess(true)
        setTimeout(() => {
          router.push('/auth/signin')
        }, 2000)
      } else {
        setError(data.error || A.failed)
      }
    } catch (error) {
      console.error('Reset password error:', error)
      setError('An error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center gap-7 px-4 py-10">
        <Link href="/" className="flex items-center gap-2.5 text-[var(--text-primary)]" aria-label={A.home}>
          <LogoIcon width={36} height={36} />
          <span className="text-xl font-extrabold tracking-[-0.02em]">Colletro</span>
        </Link>
        <Card className="w-full max-w-md bg-[var(--bg-secondary)] border-[var(--border-color)]">
          <CardContent className="py-16 text-center">
            <CheckCircle className="mx-auto h-16 w-16 text-[var(--accent-text)] mb-6" />
            <h3 className="text-xl font-semibold text-[var(--text-primary)] mb-3">
              {A.done}
            </h3>
            <p className="text-[var(--text-secondary)] mb-6">
              {A.doneBody}
            </p>
            <Link href="/auth/signin">
              <Button className="bg-[var(--accent-color)] hover:bg-[var(--accent-color-hover)] text-[var(--accent-ink)] smooth-transition">
                {A.goSignIn}
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="relative z-10 min-h-screen flex flex-col items-center justify-center gap-7 px-4 py-10">
      <Link href="/" className="flex items-center gap-2.5 text-[var(--text-primary)]" aria-label={A.home}>
          <LogoIcon width={36} height={36} />
          <span className="text-xl font-extrabold tracking-[-0.02em]">Colletro</span>
        </Link>
        <Card className="w-full max-w-md bg-[var(--bg-secondary)] border-[var(--border-color)]">
        <CardHeader className="space-y-2">
          <CardTitle className="text-[30px] font-extrabold text-center text-[var(--text-primary)] tracking-[-0.03em]">
            Reset Password
          </CardTitle>
          <CardDescription className="text-center text-[var(--text-secondary)]">
            {A.lead}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-4 p-3 bg-[#E5484D]/10 border border-[#E5484D]/50 rounded-lg flex items-center gap-2 text-[var(--danger-color)] text-sm">
              <AlertCircle className="h-4 w-4" />
              <span>{error}</span>
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="password" className="text-[var(--text-primary)]">{A.newPw}</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--text-secondary)]" />
                <Input
                  id="password"
                  type="password"
                  placeholder={A.newPwPlaceholder}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={10}
                  className="pl-10 bg-[var(--bg-tertiary)] border-[var(--border-hover)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-color)] smooth-transition"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="text-[var(--text-primary)]">{A.confirm}</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--text-secondary)]" />
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder={A.confirmPlaceholder}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={10}
                  className="pl-10 bg-[var(--bg-tertiary)] border-[var(--border-hover)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-color)] smooth-transition"
                />
              </div>
            </div>
            <Button 
              type="submit" 
              className="w-full accent-button text-white smooth-transition font-medium" 
              disabled={loading || !token || !email}
            >
              {loading ? A.resetting : A.title}
            </Button>
          </form>
          <div className="mt-6 text-center">
            <p className="text-sm text-[var(--text-secondary)]">
              {A.remember}{' '}
              <Link 
                href="/auth/signin" 
                className="text-[var(--accent-text)] hover:underline font-medium"
              >
                {A.signIn}
              </Link>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default function ResetPasswordPage() {
  const A = useI18n().messages.authReset
  return (
    <Suspense fallback={
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center gap-7 px-4 py-10">
        <Link href="/" className="flex items-center gap-2.5 text-[var(--text-primary)]" aria-label={A.home}>
          <LogoIcon width={36} height={36} />
          <span className="text-xl font-extrabold tracking-[-0.02em]">Colletro</span>
        </Link>
        <Card className="w-full max-w-md bg-[var(--bg-secondary)] border-[var(--border-color)]">
          <CardContent className="py-16 text-center">
            <p className="text-[var(--text-secondary)]">{A.loading}</p>
          </CardContent>
        </Card>
      </div>
    }>
      <ResetPasswordForm />
    </Suspense>
  )
}

