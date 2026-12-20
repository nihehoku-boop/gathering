'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { useI18n } from '@/lib/i18n/client'

const KEY = 'colletro-nav-stack'

function readStack(): string[] {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}

/**
 * Remembers the pages visited in this tab, so "Back" knows whether the
 * previous page was one of ours. Mounted once in the root layout.
 */
export function NavTracker() {
  const pathname = usePathname()
  useEffect(() => {
    const stack = readStack()
    if (stack[stack.length - 1] === pathname) return
    if (stack[stack.length - 2] === pathname) stack.pop()
    else stack.push(pathname)
    sessionStorage.setItem(KEY, JSON.stringify(stack.slice(-50)))
  }, [pathname])
  return null
}

/**
 * "Back" above a page: returns to the previous page of this site when
 * there is one, otherwise goes to the fallback.
 */
export default function BackLink({ fallback = '/', label, className = '' }: { fallback?: string; label?: string; className?: string }) {
  const router = useRouter()
  const { messages } = useI18n()
  return (
    <Link
      href={fallback}
      onClick={(e) => {
        if (readStack().length > 1) {
          e.preventDefault()
          router.back()
        }
      }}
      className={`mb-4 inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] ${className}`}
    >
      <ArrowLeft className="h-4 w-4" />
      {label ?? messages.nav.back}
    </Link>
  )
}
