'use client'

import * as Sentry from '@sentry/nextjs'
import { useEffect } from 'react'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Capture error to Sentry
    if (process.env.NODE_ENV === 'production') {
      Sentry.captureException(error)
    }
    console.error('Global error:', error)
  }, [error])
  return (
    <html lang="en" className="dark">
      <body className="bg-[var(--bg-primary)]">
        <div className="min-h-screen flex items-center justify-center px-4">
          <div className="text-center max-w-md">
            <h1 className="text-4xl font-semibold text-[var(--text-primary)] mb-4 tracking-tight">Something went wrong!</h1>
            <p className="text-[var(--text-secondary)] mb-8 text-lg">
              {error.message || 'An unexpected error occurred'}
            </p>
            <button
              onClick={reset}
              className="px-6 py-3 bg-[var(--accent-color)] text-[var(--accent-ink)] rounded-lg hover:bg-[var(--accent-color-hover)] smooth-transition font-medium"
            >
              Try again
            </button>
          </div>
        </div>
      </body>
    </html>
  )
}

