'use client'

import { useEffect, useRef, useState, startTransition } from 'react'
import { useParams } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { ArrowUpDown, Check, ChevronLeft, ChevronRight, Grid3x3, List, Search, X } from 'lucide-react'
import { useI18n } from '@/lib/i18n/client'
import Navbar from '@/components/Navbar'
import Sidebar from '@/components/Sidebar'
import ItemStories from '@/components/series/ItemStories'
import { getBadgeEmoji } from '@/lib/badges'
import { parseTags, getTagColor } from '@/lib/tags'

interface Item {
  id: string
  name: string
  number: number | null
  isOwned: boolean
  image: string | null
}

interface Collection {
  id: string
  name: string
  description: string | null
  category: string | null
  coverImageAspectRatio?: string | null
  tags: string
  itemCount: number
  ownedCount: number
  user: {
    id: string
    name: string | null
    image: string | null
    badge?: string | null
  }
}

type SortBy = 'number-asc' | 'number-desc' | 'name-asc' | 'name-desc' | 'owned' | 'not-owned'
type Status = 'all' | 'owned' | 'missing'
type ItemsPage = { items: Item[]; pagination: { total: number; hasMore: boolean } }

// Same page size as the owner's page: 60 divides evenly into 2 to 6 columns
const PAGE_SIZE = 60

const isUnoptimizedImage = (src: string) =>
  src.startsWith('/ltbcover/') ||
  src.includes('localhost') ||
  src.includes('tcgdx') ||
  src.includes('comicvine') ||
  src.includes('tcgdex') ||
  src.toLowerCase().includes('ygoprodeck')

export default function SharedCollectionPage() {
  const params = useParams()
  const token = params.token as string
  const { messages } = useI18n()
  const Tm = messages.misc
  const C = messages.col
  const S = messages.sharedCol
  const { status: authStatus } = useSession()

  const [collection, setCollection] = useState<Collection | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [items, setItems] = useState<Item[]>([])
  const [itemsLoading, setItemsLoading] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const [listTotal, setListTotal] = useState<number | null>(null)
  const [viewMode, setViewMode] = useState<'cover' | 'list'>('cover')
  const [sortBy, setSortBy] = useState<SortBy>('number-asc')
  const [showSortMenu, setShowSortMenu] = useState(false)
  const [statusFilter, setStatusFilter] = useState<Status>('all')
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const listKey = `${sortBy}|${statusFilter}|${searchQuery}`

  useEffect(() => {
    if (!token) return
    let cancelled = false
    setLoading(true)
    setError(null)
    fetch(`/api/collections/share/${token}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        if (cancelled) return
        if (res.ok) setCollection(data)
        else setError(data.error || Tm.sharedFailed)
      })
      .catch(() => !cancelled && setError(Tm.unexpected))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  // Paging state for the current list. A fresh object per list, so a late
  // response for an old list never writes into the new one.
  const loadStateRef = useRef({ key: '', page: 0, hasMore: true, loading: false })
  // Pages already fetched in this visit, and requests still running
  const pagesRef = useRef<Map<string, Promise<ItemsPage>>>(new Map())
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  const requestPage = (key: string, page: number): Promise<ItemsPage> => {
    const id = `${key}#${page}`
    const known = pagesRef.current.get(id)
    if (known) return known
    const [sort, status, q] = key.split('|')
    let query = `page=${page}&limit=${PAGE_SIZE}&sortBy=${encodeURIComponent(sort)}`
    if (status !== 'all') query += `&status=${status}`
    if (q) query += `&q=${encodeURIComponent(q)}`
    const promise: Promise<ItemsPage> = fetch(`/api/collections/share/${token}/items?${query}`).then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return res.json()
    })
    pagesRef.current.set(id, promise)
    promise.catch(() => pagesRef.current.delete(id))
    return promise
  }

  const loadNextPage = async () => {
    const state = loadStateRef.current
    if (state.loading || !state.hasMore || !state.key) return
    const page = state.page + 1
    state.loading = true
    setItemsLoading(true)
    try {
      const data = await requestPage(state.key, page)
      if (loadStateRef.current !== state) return
      state.page = page
      state.hasMore = Boolean(data.pagination?.hasMore)
      setHasMore(state.hasMore)
      if (typeof data.pagination?.total === 'number') setListTotal(data.pagination.total)
      startTransition(() => {
        setItems((prev) => {
          if (page === 1) return data.items
          const seen = new Set(prev.map((i) => i.id))
          return [...prev, ...data.items.filter((i) => !seen.has(i.id))]
        })
      })
      // Warm the next page so it is usually there before the visitor scrolls to it
      if (state.hasMore) requestPage(state.key, page + 1).catch(() => {})
    } catch (err) {
      console.error('Error fetching shared items:', err)
    } finally {
      state.loading = false
      if (loadStateRef.current === state) setItemsLoading(false)
    }
  }

  // Start over whenever sort, filter or search change
  useEffect(() => {
    if (!collection) return
    loadStateRef.current = { key: listKey, page: 0, hasMore: true, loading: false }
    setItems([])
    setHasMore(true)
    setListTotal(null)
    setItemsLoading(false)
    loadNextPage()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collection?.id, listKey])

  // Infinite scroll: a sentinel below the grid starts the next page early
  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !hasMore) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) loadNextPage()
    }, { rootMargin: '1200px 0px' })
    observer.observe(el)
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length, hasMore, viewMode])

  // Debounce the search box so typing doesn't fire a request per keystroke
  useEffect(() => {
    const t = setTimeout(() => setSearchQuery(searchInput.trim().replace(/\|/g, ' ')), 300)
    return () => clearTimeout(t)
  }, [searchInput])

  const selectedIndex = selectedId ? items.findIndex((i) => i.id === selectedId) : -1
  const selected = selectedIndex >= 0 ? items[selectedIndex] : null
  const step = (by: number) => {
    if (!items.length) return
    const current = selectedIndex >= 0 ? selectedIndex : 0
    setSelectedId(items[(current + by + items.length) % items.length].id)
  }

  // Detail panel keyboard: Escape closes, arrow keys step through items
  useEffect(() => {
    if (!selectedId) return
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
      if (e.key === 'Escape') setSelectedId(null)
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        step(e.key === 'ArrowRight' ? 1 : -1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const shell = (body: React.ReactNode) => (
    <>
      <Sidebar />
      <Navbar />
      <div className="cv min-h-screen text-[15px] leading-normal lg:ml-64">{body}</div>
    </>
  )

  if (loading) {
    return shell(
      <div className="mx-auto max-w-[1600px] px-4 pb-16 pt-7 sm:px-8 lg:px-10" aria-busy="true">
        <div className="animate-pulse space-y-4">
          <div className="h-12 w-1/3 rounded bg-[var(--cv-panel)]" />
          <div className="h-4 w-2/3 rounded bg-[var(--cv-panel)]" />
          <div className="h-20 rounded-xl bg-[var(--cv-panel)]" />
        </div>
        <span className="sr-only">{Tm.sharedLoading}</span>
      </div>
    )
  }

  if (error || !collection) {
    return shell(
      <div className="flex min-h-screen items-center justify-center px-6 text-center text-[var(--cv-muted)]">
        {error ?? Tm.sharedMissing}
      </div>
    )
  }

  const totalCount = collection.itemCount
  const ownedCount = collection.ownedCount
  const missingCount = Math.max(0, totalCount - ownedCount)
  const progress = totalCount > 0 ? Math.round((ownedCount / totalCount) * 100) : 0
  const tickCount = Math.min(totalCount, 120)
  const ownedTicks = totalCount > 0 ? Math.round((ownedCount / totalCount) * tickCount) : 0
  const coverAspect = collection.coverImageAspectRatio ? collection.coverImageAspectRatio.replace(':', '/') : '2/3'
  const tags = parseTags(collection.tags)
  const isFiltered = statusFilter !== 'all' || searchQuery !== ''

  const sortOptions: Array<{ value: SortBy; label: string }> = [
    { value: 'number-asc', label: C.sortNumAsc },
    { value: 'number-desc', label: C.sortNumDesc },
    { value: 'name-asc', label: S.nameAsc },
    { value: 'name-desc', label: S.nameDesc },
    { value: 'owned', label: C.sortOwned },
    { value: 'not-owned', label: C.sortMissing },
  ]

  const iconBtn = 'inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--cv-line-strong)] text-[var(--cv-ink)] transition-colors hover:bg-[var(--cv-raised)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cv-accent)]'
  const pillBtn = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-[18px] py-2.5 text-[15px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cv-accent)]'
  const primaryBtn = `${pillBtn} bg-[var(--cv-accent)] font-semibold text-[var(--cv-accent-ink)] hover:bg-[var(--cv-accent-hover)]`
  const ghostBtn = `${pillBtn} border border-[var(--cv-line-strong)] text-[var(--cv-ink)] hover:bg-[var(--cv-raised)]`
  const itemLabel = (item: Item) => `${item.number !== null ? `${C.numAbbr} ${item.number}, ` : ''}${item.name}, ${item.isOwned ? S.onShelf : C.missingWord}`

  const cover = (item: Item, sizes: string, dim: number) =>
    item.image ? (
      <Image
        src={item.image}
        alt=""
        fill
        sizes={sizes}
        className="object-cover"
        style={item.isOwned ? undefined : { filter: 'grayscale(1)', opacity: dim }}
        loading="lazy"
        unoptimized={isUnoptimizedImage(item.image)}
      />
    ) : null

  return shell(
    <div className="mx-auto max-w-[1600px] px-4 pb-16 pt-7 sm:px-8 lg:px-10">
      {collection.category && <div className="text-sm text-[var(--cv-muted)]">{collection.category}</div>}

      <header className="mt-2 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div className="min-w-0 flex-[1_1_420px]">
          <h1 className="cv-display m-0 break-words text-[34px] font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-[48px]">{collection.name}</h1>
          {collection.description && <p className="mt-1.5 break-words text-[var(--cv-muted)]">{collection.description}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-[var(--cv-muted)]">
            <span>{S.by}</span>
            <Link href={`/profile/${collection.user.id}`} className="inline-flex items-center gap-2 font-semibold text-[var(--cv-ink)] hover:underline">
              {collection.user.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={collection.user.image} alt="" className="h-6 w-6 rounded-full object-cover" />
              )}
              {collection.user.badge && <span aria-hidden="true">{getBadgeEmoji(collection.user.badge) || collection.user.badge}</span>}
              {collection.user.name || Tm.anonymous}
            </Link>
            {tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full px-2.5 py-0.5 text-xs"
                style={{ backgroundColor: `${getTagColor(tag).bg}20`, color: getTagColor(tag).text, border: `1px solid ${getTagColor(tag).border}40` }}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
        {authStatus === 'unauthenticated' && (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-[var(--cv-muted)]">{S.ownPrompt}</span>
            <Link href="/auth/signup" className={primaryBtn}>{S.ownCta}</Link>
          </div>
        )}
      </header>

      <section aria-label={C.progressLabel} className="mb-7 mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl bg-[var(--cv-panel)] px-[22px] py-[18px]">
        <div className="cv-display text-[44px] font-extrabold leading-none tracking-[-0.03em] text-[var(--cv-accent-text)]">{progress}%</div>
        <div className="min-w-0 flex-[1_1_360px]">
          <div className="text-sm text-[var(--cv-ink-2)]">
            <strong className="font-semibold text-[var(--cv-ink)]">{C.ownedOfTotal.replace('{owned}', String(ownedCount)).replace('{total}', String(totalCount))}</strong>
            {S.shelf.replace('{missing}', String(missingCount))}
          </div>
          {tickCount > 0 && (
            <div aria-hidden="true" className="mt-2 flex gap-px overflow-hidden sm:gap-[2px]">
              {Array.from({ length: tickCount }).map((_, i) => (
                <span key={i} className="h-3.5 min-w-px flex-1 rounded-[1px]" style={{ background: i < ownedTicks ? 'var(--cv-accent)' : 'var(--cv-track)' }} />
              ))}
            </div>
          )}
        </div>
      </section>

      {totalCount > 0 && (
        <div className="mb-[22px] flex flex-wrap items-center gap-x-4 gap-y-3">
          <div role="group" aria-label={C.showLabel} className="inline-flex gap-1 rounded-full bg-[var(--cv-panel)] p-1">
            {([
              ['all', C.filterAll.replace('{n}', String(totalCount))],
              ['owned', C.filterOwned.replace('{n}', String(ownedCount))],
              ['missing', C.filterMissing.replace('{n}', String(missingCount))],
            ] as const).map(([value, label]) => {
              const on = statusFilter === value
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setStatusFilter(value)}
                  className={`min-h-[38px] rounded-full px-4 py-2 text-[15px] font-medium transition-colors ${on ? 'bg-[var(--cv-ink)] text-[var(--cv-ground)]' : 'text-[var(--cv-ink-2)] hover:text-[var(--cv-ink)]'}`}
                >
                  {label}
                </button>
              )
            })}
          </div>
          <label className="flex min-h-[44px] max-w-[360px] flex-[1_1_220px] items-center gap-2.5 rounded-full bg-[var(--cv-panel)] px-4">
            <Search className="h-4 w-4 shrink-0 text-[var(--cv-muted)]" aria-hidden="true" />
            <span className="sr-only">{C.findLabel}</span>
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={S.find}
              className="min-w-0 flex-1 bg-transparent text-[var(--cv-ink)] placeholder:text-[var(--cv-faint)] focus:outline-none"
            />
          </label>
          <div className="ml-auto flex items-center gap-2">
            <div className="relative">
              <button type="button" onClick={() => setShowSortMenu(!showSortMenu)} className={ghostBtn} aria-expanded={showSortMenu}>
                <ArrowUpDown className="h-4 w-4" />
                <span className="hidden sm:inline">{sortOptions.find((o) => o.value === sortBy)?.label ?? C.sort}</span>
                <span className="sm:hidden">{C.sort}</span>
              </button>
              {showSortMenu && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowSortMenu(false)} />
                  <div role="menu" className="absolute right-0 top-full z-20 mt-2 w-56 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-[var(--cv-line)] bg-[var(--cv-panel)] py-1 shadow-lg">
                    {sortOptions.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        role="menuitemradio"
                        aria-checked={sortBy === option.value}
                        onClick={() => { setSortBy(option.value); setShowSortMenu(false) }}
                        className={`flex min-h-[44px] w-full items-center justify-between px-4 text-left text-sm hover:bg-[var(--cv-raised)] ${sortBy === option.value ? 'font-semibold' : ''}`}
                      >
                        {option.label}
                        {sortBy === option.value && <Check className="h-4 w-4 text-[var(--cv-accent-text)]" />}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
            <div role="group" aria-label={C.viewLabel} className="inline-flex gap-1 rounded-full bg-[var(--cv-panel)] p-1">
              <button type="button" aria-pressed={viewMode === 'cover'} aria-label={C.coverView} title={C.coverView} onClick={() => setViewMode('cover')} className={`inline-flex h-9 w-9 items-center justify-center rounded-full ${viewMode === 'cover' ? 'bg-[var(--cv-ink)] text-[var(--cv-ground)]' : 'text-[var(--cv-ink-2)]'}`}>
                <Grid3x3 className="h-4 w-4" />
              </button>
              <button type="button" aria-pressed={viewMode === 'list'} aria-label={C.listView} title={C.listView} onClick={() => setViewMode('list')} className={`inline-flex h-9 w-9 items-center justify-center rounded-full ${viewMode === 'list' ? 'bg-[var(--cv-ink)] text-[var(--cv-ground)]' : 'text-[var(--cv-ink-2)]'}`}>
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-start gap-7">
        <div className="min-w-0 flex-1">
          {totalCount === 0 && (
            <div className="rounded-2xl bg-[var(--cv-panel)] px-6 py-16 text-center text-[var(--cv-muted)]">{Tm.sharedEmpty}</div>
          )}
          {totalCount > 0 && items.length === 0 && !itemsLoading && !hasMore && isFiltered && (
            <div className="rounded-2xl bg-[var(--cv-panel)] px-6 py-14 text-center">
              <h2 className="cv-display mb-2 text-xl font-bold">{C.noMatch}</h2>
              <p className="mb-5 text-[var(--cv-muted)]">
                {searchQuery ? C.noMatchQuery.replace('{q}', searchQuery) : statusFilter === 'owned' ? S.noneOwned : S.noneMissing}
              </p>
              <button type="button" onClick={() => { setStatusFilter('all'); setSearchInput(''); setSearchQuery('') }} className={ghostBtn}>{C.showAll}</button>
            </div>
          )}
          {totalCount > 0 && items.length === 0 && (itemsLoading || hasMore) && (
            <div className="grid gap-x-4 gap-y-[22px]" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(132px, 1fr))' }}>
              {[...Array(12)].map((_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="rounded bg-[var(--cv-panel)]" style={{ aspectRatio: coverAspect }} />
                  <div className="mt-2 h-3 w-2/3 rounded bg-[var(--cv-panel)]" />
                </div>
              ))}
            </div>
          )}

          {items.length > 0 && viewMode === 'cover' && (
            <div className="grid gap-x-4 gap-y-[22px]" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${selected ? 116 : 132}px, 1fr))` }}>
              {items.map((item) => {
                const isSelected = selectedId === item.id
                return (
                  <div key={item.id} className="group relative" style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 280px' }}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(isSelected ? null : item.id)}
                      aria-pressed={isSelected}
                      aria-label={itemLabel(item)}
                      className="flex w-full flex-col gap-2 text-left focus-visible:outline-none"
                    >
                      <span
                        className={`relative block w-full overflow-hidden rounded bg-[var(--cv-panel)] outline-offset-[3px] group-focus-visible:outline ${isSelected ? 'outline outline-2 outline-[var(--cv-accent)]' : ''}`}
                        style={{ aspectRatio: coverAspect }}
                      >
                        {cover(item, '(max-width: 640px) 45vw, (max-width: 1200px) 22vw, 180px', 0.42) ?? (
                          <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-3 text-center" style={item.isOwned ? undefined : { opacity: 0.55 }}>
                            {item.number !== null && <span className="cv-display text-2xl font-extrabold text-[var(--cv-muted)]">{item.number}</span>}
                            <span className="line-clamp-3 text-xs text-[var(--cv-faint)]">{item.name}</span>
                          </span>
                        )}
                        {item.isOwned ? (
                          <span aria-hidden="true" className="absolute right-[5px] top-[5px] flex h-[26px] w-[26px] items-center justify-center rounded-full bg-[var(--cv-accent)] text-[var(--cv-accent-ink)]">
                            <Check className="h-3 w-3" strokeWidth={3} />
                          </span>
                        ) : (
                          <>
                            <span className="pointer-events-none absolute inset-0 rounded border-[1.5px] border-dashed border-[#8E8B84]" />
                            <span className="absolute left-2 top-2 rounded-full bg-[var(--cv-ground)] px-2 py-0.5 text-[11px] font-semibold text-[var(--cv-ink)]">{C.missing}</span>
                          </>
                        )}
                      </span>
                      <span className="flex justify-between gap-2 text-[13px] text-[var(--cv-muted)]">
                        <span className="line-clamp-2 min-w-0 break-words">{item.name}</span>
                        {item.number !== null && <span className="shrink-0">{C.numAbbr} {item.number}</span>}
                      </span>
                    </button>
                  </div>
                )
              })}
              {hasMore && Array.from({ length: 6 }).map((_, i) => (
                <div key={`placeholder-${i}`} aria-hidden="true" className="animate-pulse">
                  <div className="rounded bg-[var(--cv-panel)]" style={{ aspectRatio: coverAspect }} />
                  <div className="mt-2 h-3 w-2/3 rounded bg-[var(--cv-panel)]" />
                </div>
              ))}
            </div>
          )}

          {items.length > 0 && viewMode === 'list' && (
            <ul className="divide-y divide-[var(--cv-line)] rounded-xl bg-[var(--cv-panel)]">
              {items.map((item) => {
                const isSelected = selectedId === item.id
                return (
                  <li key={item.id} className={`relative flex items-center gap-3 px-3 py-2.5 first:rounded-t-xl last:rounded-b-xl sm:px-4 ${isSelected ? 'bg-[var(--cv-raised)]' : 'hover:bg-[var(--cv-raised)]'}`}>
                    <span
                      aria-hidden="true"
                      className={`flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full ${item.isOwned ? 'bg-[var(--cv-accent)] text-[var(--cv-accent-ink)]' : 'border-2 border-[var(--cv-line-strong)] text-transparent'}`}
                    >
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                    <span className="relative block w-8 shrink-0 overflow-hidden rounded-[3px] bg-[var(--cv-raised)]" style={{ aspectRatio: coverAspect }}>
                      {cover(item, '64px', 0.5)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedId(isSelected ? null : item.id)}
                      aria-pressed={isSelected}
                      aria-label={itemLabel(item)}
                      className="min-w-0 flex-1 text-left after:absolute after:inset-0 focus-visible:outline-none"
                    >
                      <span className={`block truncate font-medium ${item.isOwned ? '' : 'text-[var(--cv-ink-2)]'}`}>
                        {item.number !== null && <span className="mr-2 text-[var(--cv-muted)]">{C.numAbbr} {item.number}</span>}
                        {item.name}
                      </span>
                    </button>
                    {!item.isOwned && <span className="shrink-0 text-xs text-[var(--cv-muted)]">{C.missing}</span>}
                  </li>
                )
              })}
            </ul>
          )}

          {items.length > 0 && (
            <div ref={sentinelRef} className="pt-6 text-center text-sm text-[var(--cv-faint)]" aria-live="polite">
              {hasMore
                ? S.showing.replace('{n}', items.length.toLocaleString()).replace('{total}', (listTotal ?? totalCount).toLocaleString())
                : items.length > PAGE_SIZE ? S.allShown.replace('{n}', items.length.toLocaleString()) : null}
            </div>
          )}
        </div>

        {selected && (
          <>
            <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setSelectedId(null)} aria-hidden="true" />
            <section
              key={selected.id}
              aria-label={C.itemDetails}
              className="cv-panel fixed inset-x-0 bottom-0 z-50 max-h-[85vh] overflow-y-auto rounded-t-2xl bg-[var(--cv-panel)] p-5 shadow-2xl lg:sticky lg:inset-auto lg:top-24 lg:z-auto lg:max-h-[calc(100vh-7rem)] lg:w-[360px] lg:shrink-0 lg:rounded-[14px] lg:shadow-none"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => step(-1)} aria-label={C.prevItem} className={iconBtn}><ChevronLeft className="h-4 w-4" /></button>
                  <button type="button" onClick={() => step(1)} aria-label={C.nextItem} className={iconBtn}><ChevronRight className="h-4 w-4" /></button>
                </div>
                <button type="button" onClick={() => setSelectedId(null)} aria-label={C.closeDetails} className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--cv-line)] text-[var(--cv-ink)] hover:bg-[var(--cv-line-strong)]"><X className="h-4 w-4" /></button>
              </div>
              <div className="mt-[18px] flex gap-4">
                <div className="relative w-[120px] shrink-0 overflow-hidden rounded bg-[var(--cv-raised)]" style={{ aspectRatio: coverAspect }}>
                  {cover(selected, '240px', 0.42) ?? <span className="absolute inset-0 flex items-center justify-center text-xs text-[var(--cv-faint)]">{C.noCover}</span>}
                </div>
                <div className="min-w-0">
                  {selected.number !== null && <div className="text-[13px] text-[var(--cv-muted)]">{C.numberN.replace('{n}', String(selected.number))}</div>}
                  <h2 className="cv-display mb-0.5 mt-1 break-words text-[26px] font-extrabold leading-[1.05] tracking-[-0.02em]">{selected.name}</h2>
                  <span className={`mt-3 inline-block rounded-full px-3 py-1 text-[13px] font-semibold ${selected.isOwned ? 'bg-[var(--cv-accent)] text-[var(--cv-accent-ink)]' : 'bg-[var(--cv-line)] text-[var(--cv-ink)]'}`}>
                    {selected.isOwned ? S.onTheShelf : C.missing}
                  </span>
                </div>
              </div>
              <ItemStories itemId={selected.id} src={`/api/collections/share/${token}/items/${selected.id}/stories`} />
            </section>
          </>
        )}
      </div>

      {items.some((i) => (i.image ?? '').includes('comicvine')) && (
        <p className="mt-10 text-sm text-[var(--cv-muted)]">
          {C.coversFrom}{' '}
          <a href="https://comicvine.gamespot.com" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[var(--cv-ink)]">Comic Vine</a>
          . © Egmont Ehapa Media.
        </p>
      )}
    </div>
  )
}
