'use client'

import { useI18n } from '@/lib/i18n/client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Bell, CheckCheck, Settings, Sparkles } from 'lucide-react'
import { btn } from '@/components/ui/controls'
import { cn } from '@/lib/utils'

interface NotificationItem {
  id: string
  type: string
  title: string
  body: string | null
  link: string | null
  image: string | null
  readAt: string | null
  createdAt: string
}

const POLL_MS = 120_000

function timeAgo(iso: string) {
  const seconds = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (seconds < 60) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.round(hours / 24)
  if (days < 7) return days === 1 ? 'yesterday' : `${days} days ago`
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

export default function NotificationBell() {
  const T2 = useI18n().messages.misc2
  const router = useRouter()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<NotificationItem[]>([])
  const [unread, setUnread] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' })
      if (!res.ok) return
      const data = await res.json()
      setItems(data.items ?? [])
      setUnread(data.unread ?? 0)
    } catch {
      // Offline or signed out: keep what we have
    } finally {
      setLoaded(true)
    }
  }, [])

  // First load, a slow poll, and a refresh whenever the tab comes back
  useEffect(() => {
    load()
    const timer = window.setInterval(() => document.visibilityState === 'visible' && load(), POLL_MS)
    const onFocus = () => load()
    window.addEventListener('focus', onFocus)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', onFocus)
    }
  }, [load])

  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onClick)
    document.addEventListener('touchstart', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('touchstart', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const markRead = useCallback(async (ids?: string[]) => {
    const now = new Date().toISOString()
    setItems((prev) => prev.map((n) => (!ids || ids.includes(n.id) ? { ...n, readAt: n.readAt ?? now } : n)))
    setUnread((prev) => (ids ? Math.max(0, prev - ids.length) : 0))
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ids ? { ids } : {}),
    }).catch(() => {})
  }, [])

  const openItem = (n: NotificationItem) => {
    if (!n.readAt) markRead([n.id])
    setOpen(false)
    if (n.link) router.push(n.link)
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} unread` : T2.notifications}
        className={cn(btn.icon, 'relative border-transparent')}
      >
        <Bell className={cn('h-5 w-5', unread > 0 && 'origin-top animate-[bell-ring_1.2s_ease-in-out_1]')} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--accent-color)] px-1 text-[10px] font-extrabold leading-none text-[var(--accent-ink)] ring-2 ring-[var(--bg-primary)]">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={T2.notifications}
          className="fixed inset-x-3 top-[calc(var(--banner-height,0px)+4.25rem)] z-[70] overflow-hidden rounded-[20px] bg-[var(--bg-secondary)] shadow-2xl ring-1 ring-[var(--border-hover)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[380px]"
        >
          <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-3.5">
            <p className="text-base font-bold text-[var(--text-primary)]">{T2.notifications}</p>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => markRead()}
                className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {T2.markAllRead}
              </button>
            )}
          </div>

          <div className="max-h-[min(70vh,460px)] overflow-y-auto px-2 pb-2">
            {!loaded ? (
              <div className="space-y-2 p-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-16 animate-pulse rounded-2xl bg-[var(--bg-tertiary)]" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-10 text-center">
                <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bg-tertiary)]">
                  <Sparkles className="h-5 w-5 text-[var(--accent-text)]" aria-hidden="true" />
                </span>
                <p className="text-sm font-semibold text-[var(--text-primary)]">{T2.nothingNew}</p>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">{T2.nothingNewBody}</p>
              </div>
            ) : (
              <ul className="space-y-1">
                {items.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => openItem(n)}
                      className={cn(
                        'flex w-full items-start gap-3 rounded-2xl p-2.5 text-left transition-colors hover:bg-[var(--bg-tertiary)]',
                        !n.readAt && 'bg-[color-mix(in_srgb,var(--accent-color)_9%,transparent)]'
                      )}
                    >
                      <span className="h-14 w-10 shrink-0 overflow-hidden rounded-md bg-[var(--bg-tertiary)]">
                        {n.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={n.image} alt="" loading="lazy" className="h-full w-full object-cover" />
                        ) : (
                          <Bell className="m-auto mt-4 h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start gap-2">
                          <span className="flex-1 text-sm font-semibold leading-snug text-[var(--text-primary)]">{n.title}</span>
                          {!n.readAt && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--accent-color)]" aria-label="Unread" />}
                        </span>
                        {n.body && <span className="mt-0.5 line-clamp-2 block text-sm text-[var(--text-secondary)]">{n.body}</span>}
                        <span className="mt-1 block text-xs text-[var(--text-muted)]">{timeAgo(n.createdAt)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-[var(--border-color)] px-2 py-1.5">
            <Link
              href="/settings#notifications"
              className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              {T2.notificationSettings}
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
