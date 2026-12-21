import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { getLocale } from '@/lib/i18n/server'

export default async function NotFound() {
  const de = (await getLocale()) === 'de'
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-primary)] px-4">
      <div className="text-center max-w-md">
        <h1 className="text-6xl font-semibold text-[var(--text-primary)] mb-4 tracking-tight">404</h1>
        <p className="text-[var(--text-secondary)] mb-8 text-lg">
          {de ? 'Diese Seite gibt es nicht. Vielleicht ist der Link alt oder vertippt.' : 'This page does not exist. The link may be old or mistyped.'}
        </p>
        <Link href="/">
          <Button className="bg-[var(--accent-color)] hover:bg-[var(--accent-color-hover)] text-[var(--accent-ink)] smooth-transition">
            {de ? 'Zur Startseite' : 'Go home'}
          </Button>
        </Link>
      </div>
    </div>
  )
}

