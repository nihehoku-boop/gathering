'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import {
  Award, BarChart3, BookOpen, Compass, ListChecks, FolderTree, Heart, Home, Library, LogIn, MessageCircle, Palette, Pencil,
  Search, Settings, Smile, Sparkles, Trophy, UserRound, Users, X,
} from 'lucide-react'
import { useI18n } from '@/lib/i18n/client'
import { COMMUNITY_ENABLED } from '@/lib/features'
import { useMobileMenu } from '@/contexts/MobileMenuContext'
import { cn } from '@/lib/utils'

interface MiniCollection {
  id: string
  name: string
  coverImage?: string | null
  ownedCount?: number
  _count?: { items?: number }
  items?: { isOwned?: boolean }[]
}

type Sheet = null | 'explore' | 'me' | 'collections'

/** Pages that bring their own frame and get no bottom bar */
const HIDDEN_ON = /^\/(auth|admin|preview-illustrations)(\/|$)/
const EXPLORE_PATHS = ['/series', '/releases', '/blog', '/people', '/characters', '/community', '/recommended', '/stories', '/collect']
const ME_PATHS = ['/profile', '/statistics', '/achievements', '/leaderboard', '/settings', '/help', '/about']
const LONG_PRESS_MS = 450

const startsWithAny = (path: string, list: string[]) => list.some((p) => path === p || path.startsWith(`${p}/`))

function counts(c: MiniCollection) {
  if (c.ownedCount !== undefined) return { owned: c.ownedCount || 0, total: c._count?.items || 0 }
  if (c.items?.length) return { owned: c.items.filter((i) => i.isOwned).length, total: c.items.length }
  return { owned: 0, total: c._count?.items || 0 }
}

/**
 * App-style tab bar for phones. The collection sits in the middle as the big button:
 * tap goes home (or back to the top), holding it opens a quick list of collections.
 */
export default function BottomNav() {
  const { messages, t } = useI18n()
  const T = messages.tabs
  const { data: session, status } = useSession()
  const pathname = usePathname() || '/'
  const router = useRouter()
  const { isSearchOpen, setIsSearchOpen, setIsSidebarOpen } = useMobileMenu()

  const [sheet, setSheet] = useState<Sheet>(null)
  const [scrolledAway, setScrolledAway] = useState(false)
  const [typing, setTyping] = useState(false)
  const [collections, setCollections] = useState<MiniCollection[] | null>(null)
  const lastFetch = useRef(0)

  const enabled = !HIDDEN_ON.test(pathname)
  const signedIn = Boolean(session?.user?.id)

  // Reserve room at the bottom of every page and let fixed bars sit above the tab bar
  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('has-bottom-nav', enabled)
    return () => root.classList.remove('has-bottom-nav')
  }, [enabled])

  // A new page: close sheets and bring the bar back
  useEffect(() => {
    setSheet(null)
    setScrolledAway(false)
  }, [pathname])

  // Slide away while scrolling down, come back on the way up
  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      if (y > last + 8 && y > 120) setScrolledAway(true)
      else if (y < last - 8 || y < 60) setScrolledAway(false)
      last = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Hide while the keyboard is up, so it never sits on top of a text field
  useEffect(() => {
    const isField = (el: EventTarget | null) =>
      el instanceof HTMLElement &&
      (el.isContentEditable ||
        el.tagName === 'TEXTAREA' ||
        el.tagName === 'SELECT' ||
        (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'range', 'color', 'file'].includes((el as HTMLInputElement).type)))
    const onIn = (e: FocusEvent) => isField(e.target) && setTyping(true)
    const onOut = (e: FocusEvent) => isField(e.target) && setTyping(false)
    document.addEventListener('focusin', onIn)
    document.addEventListener('focusout', onOut)
    return () => {
      document.removeEventListener('focusin', onIn)
      document.removeEventListener('focusout', onOut)
    }
  }, [])

  // Escape closes a sheet
  useEffect(() => {
    if (!sheet) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSheet(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheet])

  const loadCollections = useCallback(async (force = false) => {
    if (!force && Date.now() - lastFetch.current < 30_000) return
    lastFetch.current = Date.now()
    try {
      const res = await fetch('/api/collections', { cache: 'no-store' })
      if (res.ok) setCollections(await res.json())
    } catch {
      /* the ring simply stays empty */
    }
  }, [])

  // Collections feed the progress ring and the quick list; refresh now and then, not on every page
  useEffect(() => {
    if (!signedIn || !enabled) return
    loadCollections()
  }, [signedIn, enabled, pathname, loadCollections])

  useEffect(() => {
    const onUpdate = () => setTimeout(() => loadCollections(true), 100)
    window.addEventListener('collectionsUpdated', onUpdate)
    return () => window.removeEventListener('collectionsUpdated', onUpdate)
  }, [loadCollections])

  const percent = useMemo(() => {
    if (!collections?.length) return 0
    let owned = 0
    let total = 0
    for (const c of collections) {
      const n = counts(c)
      owned += n.owned
      total += n.total
    }
    return total > 0 ? Math.round((owned / total) * 100) : 0
  }, [collections])

  // Long press on the middle button
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const longPressed = useRef(false)
  const startPress = () => {
    longPressed.current = false
    pressTimer.current = setTimeout(() => {
      longPressed.current = true
      navigator.vibrate?.(10)
      loadCollections(true)
      setSheet('collections')
    }, LONG_PRESS_MS)
  }
  const endPress = () => {
    if (pressTimer.current) clearTimeout(pressTimer.current)
    pressTimer.current = null
  }

  const toTop = (e: React.MouseEvent, href: string) => {
    setIsSearchOpen(false)
    setSheet(null)
    if (pathname === href) {
      e.preventDefault()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  if (!enabled || status === 'loading') return <Spacer />

  const collectionActive = signedIn && !sheet && !isSearchOpen && (pathname === '/' || (pathname.startsWith('/collections/') && !pathname.startsWith('/collections/share')))
  const exploreActive = sheet === 'explore' || (!sheet && !isSearchOpen && startsWithAny(pathname, EXPLORE_PATHS))
  const meActive = sheet === 'me' || (!sheet && !isSearchOpen && startsWithAny(pathname, ME_PATHS))
  const wishActive = !sheet && !isSearchOpen && startsWithAny(pathname, ['/wishlist'])
  const searchActive = isSearchOpen && !sheet
  const away = (scrolledAway || typing) && !sheet

  const exploreLinks = [
    { href: '/series', label: t('series.nav'), icon: BookOpen },
    { href: '/people', label: t('stories.peopleNav'), icon: Palette },
    { href: '/characters', label: t('stories.charactersNav'), icon: Smile },
    // Both need an account; guests would only land on the sign-in page
    ...(signedIn
      ? [
          ...(COMMUNITY_ENABLED ? [{ href: '/community', label: t('nav.community'), icon: Users }] : []),
          { href: '/recommended', label: t('nav.readyMade'), icon: ListChecks },
        ]
      : []),
    { href: '/releases', label: t('releases.nav'), icon: Sparkles },
    { href: '/blog', label: messages.blog.name, icon: MessageCircle },
  ]
  const Tf = messages.landing.footer
  const infoLinks = [
    { href: '/about', label: Tf.about },
    { href: '/help', label: Tf.help },
    { href: '/impressum', label: Tf.imprint },
    { href: '/privacy', label: Tf.privacy },
    { href: '/terms', label: Tf.terms },
    { href: '/cookies', label: Tf.cookies },
  ]
  const user = session?.user
  const meLinks = user
    ? [
        { href: `/profile/${user.id}`, label: T.myProfile, icon: UserRound },
        { href: '/statistics', label: t('nav.statistics'), icon: BarChart3 },
        { href: '/achievements', label: t('nav.achievements'), icon: Award },
        { href: '/leaderboard', label: t('nav.leaderboard'), icon: Trophy },
        { href: '/profile', label: T.editProfile, icon: Pencil },
        { href: '/settings', label: t('nav.settings'), icon: Settings },
      ]
    : []

  return (
    <>
      <Spacer />

      <nav
        aria-label={T.mainNav}
        className={cn(
          'fixed inset-x-0 bottom-0 z-40 transition-transform duration-200 ease-out motion-reduce:transition-none sm:hidden',
          away && 'translate-y-full'
        )}
      >
        <div className="border-t border-[var(--border-color)] bg-[var(--bg-primary)] pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto grid h-16 max-w-md grid-cols-5 px-1">
            {signedIn ? (
              <>
                <TabButton label={T.explore} icon={Compass} active={exploreActive} onClick={() => { setIsSearchOpen(false); setSheet(sheet === 'explore' ? null : 'explore') }} expanded={sheet === 'explore'} />
                <TabButton
                  label={T.search}
                  icon={Search}
                  active={searchActive}
                  onClick={() => {
                    setSheet(null)
                    const next = !isSearchOpen
                    setIsSearchOpen(next)
                    if (next) window.scrollTo({ top: 0 })
                  }}
                />
                <CenterButton
                  label={T.collection}
                  active={collectionActive}
                  percent={collections ? percent : null}
                  onClick={(e) => {
                    if (longPressed.current) {
                      e.preventDefault()
                      longPressed.current = false
                      return
                    }
                    toTop(e, '/')
                  }}
                  onPressStart={startPress}
                  onPressEnd={endPress}
                />
                <TabLink href="/wishlist" label={T.wishlist} icon={Heart} active={wishActive} onClick={(e) => toTop(e, '/wishlist')} />
                <TabButton label={T.me} icon={UserRound} active={meActive} onClick={() => { setIsSearchOpen(false); setSheet(sheet === 'me' ? null : 'me') }} expanded={sheet === 'me'} />
              </>
            ) : (
              <>
                <TabLink href="/" label={T.home} icon={Home} active={pathname === '/' && !sheet} onClick={(e) => toTop(e, '/')} />
                <TabButton label={T.explore} icon={Compass} active={exploreActive} onClick={() => setSheet(sheet === 'explore' ? null : 'explore')} expanded={sheet === 'explore'} />
                <CenterButton label={T.join} href="/auth/signup" icon={Sparkles} active={false} percent={null} onClick={() => setSheet(null)} />
                <TabLink href="/series" label={T.series} icon={BookOpen} active={!sheet && startsWithAny(pathname, ['/series'])} onClick={(e) => toTop(e, '/series')} />
                <TabLink href="/auth/signin" label={T.signIn} icon={LogIn} active={false} />
              </>
            )}
          </div>
        </div>
      </nav>

      {sheet && (
        <BottomSheet title={sheet === 'explore' ? T.explore : sheet === 'me' ? T.me : T.yourCollections} closeLabel={T.close} onClose={() => setSheet(null)}>
          {sheet === 'explore' && (
            <div className="grid grid-cols-2 gap-2">
              {exploreLinks.map((l, i) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setSheet(null)}
                  className={cn(
                    'flex items-center gap-3 rounded-2xl bg-[var(--bg-tertiary)] px-4 py-3.5 text-sm font-medium text-[var(--text-primary)] active:scale-[0.98]',
                    exploreLinks.length % 2 === 1 && i === exploreLinks.length - 1 && 'col-span-2',
                    startsWithAny(pathname, [l.href]) && 'ring-2 ring-[var(--accent-color)]'
                  )}
                >
                  <l.icon className="h-5 w-5 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
                  <span className="min-w-0 truncate">{l.label}</span>
                </Link>
              ))}
              <div className="col-span-2 mt-2 flex flex-wrap justify-center gap-x-4 gap-y-2 px-2 text-xs text-[var(--text-muted)]">
                {infoLinks.map((l) => (
                  <Link key={l.href} href={l.href} onClick={() => setSheet(null)} className="py-1 active:text-[var(--text-primary)]">
                    {l.label}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {sheet === 'me' && user && (
            <>
              <div className="mb-3 flex items-center gap-3 rounded-2xl bg-[var(--bg-tertiary)] p-3">
                <span className="h-11 w-11 shrink-0 overflow-hidden rounded-full bg-[var(--accent-color)]">
                  {user.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={user.image} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center font-extrabold text-[var(--accent-ink)]">{(user.name || 'C')[0]?.toUpperCase()}</span>
                  )}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[var(--text-primary)]">{user.name || 'Collector'}</p>
                  {collections && <p className="text-xs text-[var(--text-muted)]">{T.overall.replace('{p}', String(percent))}</p>}
                </div>
              </div>
              <div className="space-y-0.5">
                {meLinks.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    onClick={() => setSheet(null)}
                    className={cn(
                      'flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] text-[var(--text-primary)] active:bg-[var(--bg-tertiary)]',
                      pathname === l.href && 'bg-[var(--bg-tertiary)] font-medium'
                    )}
                  >
                    <l.icon className="h-5 w-5 text-[var(--text-secondary)]" aria-hidden="true" />
                    {l.label}
                  </Link>
                ))}
              </div>
              <p className="mt-3 px-3 text-xs text-[var(--text-muted)]">{T.longPressHint}</p>
            </>
          )}

          {sheet === 'collections' && (
            <>
              {collections === null ? (
                <div className="space-y-2" aria-busy="true">
                  {[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-2xl bg-[var(--bg-tertiary)]" />)}
                </div>
              ) : collections.length === 0 ? (
                <p className="py-6 text-center text-sm text-[var(--text-muted)]">{T.noCollections}</p>
              ) : (
                <div className="space-y-1.5">
                  {collections.map((c) => {
                    const n = counts(c)
                    const p = n.total > 0 ? Math.round((n.owned / n.total) * 100) : 0
                    return (
                      <Link
                        key={c.id}
                        href={`/collections/${c.id}`}
                        onClick={() => setSheet(null)}
                        className={cn(
                          'flex items-center gap-3 rounded-2xl bg-[var(--bg-tertiary)] p-2.5 pr-4 active:scale-[0.99]',
                          pathname === `/collections/${c.id}` && 'ring-2 ring-[var(--accent-color)]'
                        )}
                      >
                        <span className="flex h-11 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[var(--bg-secondary)]">
                          {c.coverImage ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={c.coverImage} alt="" className="h-full w-full object-cover" loading="lazy" />
                          ) : (
                            <Library className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-[var(--text-primary)]">{c.name}</span>
                          <span className="mt-1 flex items-center gap-2">
                            <span className="h-1 flex-1 overflow-hidden rounded-full bg-[var(--bg-secondary)]">
                              <span className="block h-full rounded-full bg-[var(--accent-color)]" style={{ width: `${p}%` }} />
                            </span>
                            <span className="shrink-0 text-[11px] tabular-nums text-[var(--text-muted)]">
                              {T.ownedOf.replace('{n}', String(n.owned)).replace('{total}', String(n.total))}
                            </span>
                          </span>
                        </span>
                      </Link>
                    )
                  })}
                </div>
              )}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link href="/" onClick={() => setSheet(null)} className="flex items-center justify-center gap-2 rounded-full bg-[var(--bg-tertiary)] px-3 py-2.5 text-sm font-medium text-[var(--text-primary)]">
                  <Library className="h-4 w-4" aria-hidden="true" />
                  {T.allCollections}
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setSheet(null)
                    setIsSidebarOpen(true)
                  }}
                  className="flex items-center justify-center gap-2 rounded-full bg-[var(--bg-tertiary)] px-3 py-2.5 text-sm font-medium text-[var(--text-primary)]"
                >
                  <FolderTree className="h-4 w-4" aria-hidden="true" />
                  {T.organize}
                </button>
              </div>
            </>
          )}
        </BottomSheet>
      )}
    </>
  )
}

/** Keeps the end of each page clear of the bar (zero height from tablet width up) */
function Spacer() {
  return <div aria-hidden="true" className="sm:hidden" style={{ height: 'var(--bottom-nav-h, 0px)' }} />
}

const tabClass = 'group flex flex-col items-center justify-end gap-1 pb-2.5 text-[11px] font-medium leading-none outline-none'

function TabIcon({ icon: Icon, active }: { icon: typeof Home; active: boolean }) {
  return (
    <span
      className={cn(
        'flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-150 group-focus-visible:ring-2 group-focus-visible:ring-[var(--accent-color)]',
        active ? 'bg-[color-mix(in_srgb,var(--accent-color)_20%,transparent)] text-[var(--accent-text)]' : 'text-[var(--text-secondary)] group-active:bg-[var(--bg-tertiary)]'
      )}
    >
      <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
    </span>
  )
}

function TabLink({ href, label, icon, active, onClick }: { href: string; label: string; icon: typeof Home; active: boolean; onClick?: (e: React.MouseEvent) => void }) {
  return (
    <Link href={href} onClick={onClick} aria-current={active ? 'page' : undefined} className={cn(tabClass, active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]')}>
      <TabIcon icon={icon} active={active} />
      <span className="max-w-full truncate px-0.5">{label}</span>
    </Link>
  )
}

function TabButton({ label, icon, active, onClick, expanded }: { label: string; icon: typeof Home; active: boolean; onClick: () => void; expanded?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-expanded={expanded} aria-pressed={expanded === undefined ? active : undefined} className={cn(tabClass, active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]')}>
      <TabIcon icon={icon} active={active} />
      <span className="max-w-full truncate px-0.5">{label}</span>
    </button>
  )
}

/** The raised middle button. With a percentage it draws the collection progress as a ring. */
function CenterButton({
  label, href = '/', icon: Icon = Library, active, percent, onClick, onPressStart, onPressEnd,
}: {
  label: string
  href?: string
  icon?: typeof Home
  active: boolean
  percent: number | null
  onClick: (e: React.MouseEvent) => void
  onPressStart?: () => void
  onPressEnd?: () => void
}) {
  const size = 60
  const stroke = 3
  const r = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  return (
    <Link
      href={href}
      onClick={onClick}
      onPointerDown={onPressStart}
      onPointerUp={onPressEnd}
      onPointerLeave={onPressEnd}
      onPointerCancel={onPressEnd}
      onContextMenu={(e) => onPressStart && e.preventDefault()}
      aria-current={active ? 'page' : undefined}
      className={cn(tabClass, 'relative select-none', active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]')}
      style={{ WebkitTouchCallout: 'none' } as React.CSSProperties}
    >
      <span className="relative -mt-7 flex items-center justify-center rounded-full bg-[var(--bg-primary)] transition-transform duration-150 group-active:scale-95" style={{ width: size + 6, height: size + 6 }}>
        {percent !== null && (
          <svg width={size} height={size} className="absolute -rotate-90" aria-hidden="true">
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border-hover)" strokeWidth={stroke} />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke="var(--accent-color)"
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={circ * (1 - Math.min(100, Math.max(0, percent)) / 100)}
              className="transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
            />
          </svg>
        )}
        <span
          className={cn(
            'flex h-[48px] w-[48px] items-center justify-center rounded-full bg-[var(--accent-color)] text-[var(--accent-ink)] shadow-lg group-focus-visible:ring-2 group-focus-visible:ring-[var(--text-primary)]',
            active && 'shadow-[0_6px_20px_-4px_var(--accent-color)]'
          )}
        >
          <Icon className="h-6 w-6" strokeWidth={2.4} aria-hidden="true" />
        </span>
      </span>
      <span className={cn('max-w-full truncate px-0.5', active && 'font-semibold')}>
        {label}
        {percent !== null && <span className="sr-only"> ({percent}%)</span>}
      </span>
    </Link>
  )
}

function BottomSheet({ title, closeLabel, onClose, children }: { title: string; closeLabel: string; onClose: () => void; children: ReactNode }) {
  const panelRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    panelRef.current?.focus()
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
    }
  }, [])
  return (
    <div className="fixed inset-0 z-[60] sm:hidden" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label={closeLabel} onClick={onClose} className="absolute inset-0 animate-[fade-in_150ms_ease-out] bg-black/55" />
      <div
        ref={panelRef}
        tabIndex={-1}
        className="absolute inset-x-0 bottom-0 max-h-[80vh] animate-[sheetUp_220ms_cubic-bezier(0.2,0.8,0.2,1)] overflow-y-auto rounded-t-[28px] bg-[var(--bg-secondary)] px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2 shadow-2xl outline-none ring-1 ring-[var(--border-hover)] motion-reduce:animate-none"
      >
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-[var(--border-hover)]" aria-hidden="true" />
        <div className="mb-3 flex items-center justify-between px-1">
          <h2 className="font-display text-lg font-extrabold text-[var(--text-primary)]">{title}</h2>
          <button type="button" onClick={onClose} aria-label={closeLabel} className="rounded-full p-2 text-[var(--text-secondary)] active:bg-[var(--bg-tertiary)]">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
