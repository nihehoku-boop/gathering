'use client'

import { useI18n } from '@/lib/i18n/client'
import LanguageSwitch from './LanguageSwitch'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { signOut, useSession } from 'next-auth/react'
import { BadgeCheck, Bug, ChevronDown, CupSoda, HelpCircle, Library, LogOut, PanelLeft, Pencil, Search, Settings, Shield, UserRound, X } from 'lucide-react'
import LogoIcon from './LogoIcon'
import EmailVerificationBanner from './EmailVerificationBanner'
import NotificationBell from './NotificationBell'
import BugReportDialog from './BugReportDialog'
import { useMobileMenu } from '@/contexts/MobileMenuContext'
import { getBadgeEmoji } from '@/lib/badges'
import { btn } from '@/components/ui/controls'
import { cn } from '@/lib/utils'

interface SearchResult {
  kind: 'collection' | 'item'
  id: string
  title: string
  subtitle: string
  image: string | null
  href: string
}

/** Search your collections and items from anywhere. ⌘K or Ctrl+K focuses it. */
function QuickSearch({ className, autoFocus }: { className?: string; autoFocus?: boolean }) {
  const T2 = useI18n().messages.misc2
  const TT = useI18n().messages.tabs
  const { t } = useI18n()
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const requestId = useRef(0)

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus()
  }, [autoFocus])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
        inputRef.current?.select()
      }
    }
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [])

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setResults([])
      setLoading(false)
      return
    }
    const id = ++requestId.current
    setLoading(true)
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}&limit=5`)
        if (!res.ok) throw new Error()
        const data = await res.json()
        if (id !== requestId.current) return
        const next: SearchResult[] = [
          ...(data.collections || []).map((c: any) => ({
            kind: 'collection' as const,
            id: c.id,
            title: c.name,
            subtitle: `${TT.qsItemsN.replace('{n}', String(c.itemCount))}${c.category ? `, ${c.category}` : ''}`,
            image: c.coverImage,
            href: `/collections/${c.id}`,
          })),
          ...(data.items || []).map((i: any) => ({
            kind: 'item' as const,
            id: i.id,
            title: i.name,
            subtitle: `${i.collectionName}${i.number != null ? `, ${TT.qsNo} ${i.number}` : ''}${i.isOwned ? `, ${TT.qsOwned}` : ''}`,
            image: i.image,
            href: `/collections/${i.collectionId}?search=${encodeURIComponent(i.name)}`,
          })),
        ]
        setResults(next)
        setActive(0)
      } catch {
        if (id === requestId.current) setResults([])
      } finally {
        if (id === requestId.current) setLoading(false)
      }
    }, 220)
    return () => clearTimeout(timer)
  }, [query])

  const go = (r: SearchResult) => {
    setOpen(false)
    setQuery('')
    inputRef.current?.blur()
    router.push(r.href)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setOpen(false)
      inputRef.current?.blur()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault()
      go(results[active])
    }
  }

  const showPanel = open && query.trim().length >= 2
  const groups = (['collection', 'item'] as const).map((kind) => ({
    kind,
    title: kind === 'collection' ? TT.qsCollections : TT.qsItems,
    list: results.filter((r) => r.kind === kind),
  }))

  return (
    <div ref={boxRef} className={cn('relative', className)}>
      <label className="flex h-10 items-center gap-2 rounded-full bg-[var(--bg-secondary)] px-4 text-sm focus-within:ring-2 focus-within:ring-[var(--border-hover)]">
        <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
        <span className="sr-only">{t('nav.search')}</span>
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={t('nav.search')}
          role="combobox"
          aria-expanded={showPanel}
          aria-controls="quick-search-results"
          aria-autocomplete="list"
          className="min-w-0 flex-1 bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
        {query ? (
          <button type="button" onClick={() => setQuery('')} aria-label={t('nav.clearSearch')} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
            <X className="h-4 w-4" />
          </button>
        ) : (
          <kbd className="hidden rounded-md border border-[var(--border-hover)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)] xl:inline">⌘K</kbd>
        )}
      </label>

      {showPanel && (
        <div
          id="quick-search-results"
          role="listbox"
          className="absolute left-0 right-0 top-12 z-[70] max-h-[70vh] overflow-y-auto rounded-[20px] bg-[var(--bg-secondary)] p-2 shadow-2xl ring-1 ring-[var(--border-hover)]"
        >
          {loading && results.length === 0 && <p className="px-3 py-3 text-sm text-[var(--text-muted)]">{T2.searching}</p>}
          {!loading && results.length === 0 && <p className="px-3 py-3 text-sm text-[var(--text-secondary)]">{TT.qsNothing.replace('{q}', query.trim())}</p>}
          {groups.map(
            (g) =>
              g.list.length > 0 && (
                <div key={g.kind} className="py-1">
                  <div className="px-3 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">{g.title}</div>
                  {g.list.map((r) => {
                    const index = results.indexOf(r)
                    return (
                      <button
                        key={`${r.kind}-${r.id}`}
                        type="button"
                        role="option"
                        aria-selected={index === active}
                        onMouseEnter={() => setActive(index)}
                        onClick={() => go(r)}
                        className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left', index === active && 'bg-[var(--bg-tertiary)]')}
                      >
                        <span className={cn('flex h-10 shrink-0 items-center justify-center overflow-hidden bg-[var(--bg-tertiary)]', r.kind === 'item' ? 'w-7 rounded-md' : 'w-10 rounded-lg')}>
                          {r.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={r.image} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <Library className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-[var(--text-primary)]">{r.title}</span>
                          <span className="block truncate text-xs text-[var(--text-muted)]">{r.subtitle}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              )
          )}
        </div>
      )}
    </div>
  )
}

/** Avatar button with the account menu. */
function AccountMenu({ isAdmin }: { isAdmin: boolean }) {
  const { t } = useI18n()
  const { data: session } = useSession()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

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

  if (!session?.user) return null
  const user = session.user
  const name = user.name || 'Collector'
  const badge = getBadgeEmoji(user.badge)
  const items = [
    { href: `/profile/${user.id}`, label: t('nav.viewProfile'), icon: UserRound },
    { href: '/profile', label: t('nav.editProfile'), icon: Pencil },
    { href: '/settings', label: t('nav.settings'), icon: Settings },
    { href: '/help', label: t('nav.help'), icon: HelpCircle },
    { href: '/about', label: t('nav.about'), icon: Library },
    ...(isAdmin ? [{ href: '/admin', label: 'Admin', icon: Shield }] : []),
  ]

  return (
    <div ref={ref} className="relative">
      <BugReportDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex h-10 items-center gap-2 rounded-full py-1 pl-1 pr-1 transition-colors hover:bg-[var(--bg-secondary)] sm:pr-3"
      >
        <span className="h-8 w-8 overflow-hidden rounded-full bg-[var(--accent-color)]">
          {user.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.image} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-sm font-extrabold text-[var(--accent-ink)]">{name[0]?.toUpperCase()}</span>
          )}
        </span>
        <span className="hidden max-w-[160px] items-center gap-1.5 text-sm font-medium text-[var(--text-primary)] sm:flex">
          {badge && <span aria-hidden="true">{badge}</span>}
          <span className="truncate">{name}</span>
          {user.isVerified && <BadgeCheck className="h-4 w-4 shrink-0 text-[var(--info-color)]" aria-label="Verified" />}
        </span>
        <ChevronDown className={cn('hidden h-4 w-4 text-[var(--text-muted)] transition-transform sm:block', open && 'rotate-180')} aria-hidden="true" />
        <span className="sr-only">{t('nav.accountMenu')}</span>
      </button>

      {open && (
        <div role="menu" className="absolute right-0 top-12 z-[70] w-64 overflow-hidden rounded-[20px] bg-[var(--bg-secondary)] p-2 shadow-2xl ring-1 ring-[var(--border-hover)]">
          <div className="px-3 pb-2 pt-1.5">
            <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{name}</p>
            <p className="truncate text-xs text-[var(--text-muted)]">{user.email}</p>
          </div>
          <div className="my-1 h-px bg-[var(--border-color)]" />
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              role="menuitem"
              className={cn(
                'flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]',
                pathname === item.href && 'bg-[var(--bg-tertiary)] font-medium'
              )}
            >
              <item.icon className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
              {item.label}
            </Link>
          ))}
          <div className="my-1 h-px bg-[var(--border-color)]" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              setFeedbackOpen(true)
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]"
          >
            <Bug className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
            {t('nav.feedback')}
          </button>
          <a
            href="https://buymeacoffee.com/henske"
            target="_blank"
            rel="noopener noreferrer"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]"
          >
            <CupSoda className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
            {t('nav.tip')}
          </a>
          <div className="my-1 h-px bg-[var(--border-color)]" />
          <div className="flex items-center justify-between gap-3 px-3 py-1.5 sm:hidden">
            <span className="text-sm text-[var(--text-primary)]">{t('language.label')}</span>
            <LanguageSwitch />
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => signOut({ callbackUrl: '/auth/signin' })}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]"
          >
            <LogOut className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
            {t('nav.signOut')}
          </button>
        </div>
      )}
    </div>
  )
}

export default function Navbar() {
  const T2 = useI18n().messages.misc2
  const { toggleSidebar, isSearchOpen: mobileSearch, setIsSearchOpen: setMobileSearch } = useMobileMenu()
  const { t } = useI18n()
  const { data: session, status } = useSession()
  const [isAdmin, setIsAdmin] = useState(false)
  const pathname = usePathname()

  useEffect(() => setMobileSearch(false), [pathname, setMobileSearch])

  const checkAdmin = useCallback(() => {
    if (!session?.user?.id) return setIsAdmin(false)
    fetch('/api/user/check-admin')
      .then((res) => (res.ok ? res.json() : { isAdmin: false }))
      .then((data) => setIsAdmin(Boolean(data.isAdmin)))
      .catch(() => setIsAdmin(false))
  }, [session?.user?.id])

  useEffect(() => {
    checkAdmin()
  }, [checkAdmin])

  return (
    <>
      <EmailVerificationBanner />
      {/* Reserve the banner's height so it never covers the bar or the page */}
      <div aria-hidden style={{ height: 'var(--banner-height, 0px)' }} />
      <nav className="glass sticky z-50 border-b border-[var(--border-color)] lg:ml-64" style={{ top: 'var(--banner-height, 0px)' }}>
        {/* Same column as the page content, so the edges line up */}
        <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-3 px-4 sm:px-8 lg:px-10">
          <button
            type="button"
            onClick={toggleSidebar}
            className="-ml-2 hidden rounded-full p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] sm:block lg:hidden"
            aria-label={T2.openSidebar}
          >
            <PanelLeft className="h-6 w-6" />
          </button>

          {mobileSearch ? (
            <QuickSearch className="flex-1 sm:hidden" autoFocus />
          ) : (
            <Link href="/" className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none lg:hidden">
              <LogoIcon width={26} height={26} />
              <span className="text-xl font-extrabold tracking-[-0.02em] text-[var(--text-primary)]">Colletro</span>
            </Link>
          )}

          {session && <QuickSearch className="hidden w-full max-w-md sm:block lg:max-w-lg" />}
          <div className="hidden flex-1 sm:block" />

          {session ? (
            <div className="flex items-center gap-1">
              {mobileSearch && (
                <button
                  type="button"
                  onClick={() => setMobileSearch(false)}
                  className={cn(btn.icon, 'border-transparent sm:hidden')}
                  aria-label={T2.closeSearch}
                >
                  <X className="h-5 w-5" />
                </button>
              )}
              <LanguageSwitch className="hidden sm:inline-flex" />
              <NotificationBell />
              <AccountMenu isAdmin={isAdmin} />
            </div>
          ) : (
            status !== 'loading' && (
              <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                <LanguageSwitch className="hidden sm:inline-flex" />
                <Link href="/auth/signin" className={cn(btn.ghost, 'hidden border-transparent px-3 sm:inline-flex sm:px-4')}>
                  {t('nav.signIn')}
                </Link>
                <Link href="/auth/signup" className={cn(btn.primary, 'hidden px-4 sm:inline-flex sm:px-5')}>
                  {t('nav.getStarted')}
                </Link>
              </div>
            )
          )}
        </div>
      </nav>
    </>
  )
}
