'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { BadgeCheck, Edit, Flag, Heart, List, MoreHorizontal, Plus, Trash2, Users } from 'lucide-react'
import TagSelector from '@/components/TagSelector'
import ShareToCommunityDialog from './ShareToCommunityDialog'
import EditCommunityCollectionDialog from './EditCommunityCollectionDialog'
import ReportCollectionDialog from './ReportCollectionDialog'
import AddCollectionPreviewDialog from './AddCollectionPreviewDialog'
import CommunityCollectionItemsManager from './CommunityCollectionItemsManager'
import AlertDialog from './ui/alert-dialog'
import { useAlert } from '@/hooks/useAlert'
import { useDebounce } from '@/hooks/useDebounce'
import { getBadgeEmoji } from '@/lib/badges'
import { cn } from '@/lib/utils'
import { CatalogCard, CategoryChips, SortSelect } from './catalog/CatalogCard'
import { EmptyState, SearchField, TileSkeletons, btn } from './ui/controls'

interface CommunityCollection {
  id: string
  name: string
  description: string | null
  category: string | null
  coverImage: string | null
  coverImageFit?: string | null
  tags: string
  items: Array<{ id: string; name: string; number: number | null }>
  _count?: { items: number; votes?: number }
  userId: string
  user: {
    id: string
    name: string | null
    email?: string
    image: string | null
    badge: string | null
    isVerified: boolean
  }
  createdAt: string
  upvotes?: number
  score?: number
  userVote?: 'upvote' | null
}

type SortOption = 'popular' | 'newest' | 'oldest' | 'mostItems' | 'leastItems' | 'alphabetical'

const SORTS: Array<{ value: SortOption; label: string }> = [
  { value: 'popular', label: 'Most liked' },
  { value: 'newest', label: 'Newest first' },
  { value: 'alphabetical', label: 'Name, A to Z' },
  { value: 'mostItems', label: 'Most items' },
  { value: 'leastItems', label: 'Fewest items' },
  { value: 'oldest', label: 'Oldest first' },
]

const PAGE_SIZE = 24

export type CommunityListInitialData = {
  collections: CommunityCollection[]
  pagination: { page: number; limit: number; total: number; totalPages: number; hasMore: boolean }
}

export default function CommunityCollectionsList({ initialData = null }: { initialData?: CommunityListInitialData | null } = {}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { data: session } = useSession()

  const [collections, setCollections] = useState<CommunityCollection[]>(() => initialData?.collections ?? [])
  const [total, setTotal] = useState(initialData?.pagination?.total ?? 0)
  const [hasMore, setHasMore] = useState(initialData?.pagination?.hasMore ?? true)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(!initialData)
  const [loadingMore, setLoadingMore] = useState(false)
  const [failed, setFailed] = useState(false)
  const [searchInput, setSearchInput] = useState(() => searchParams.get('q') ?? '')
  const [category, setCategory] = useState(() => searchParams.get('category') ?? '')
  const [sortBy, setSortBy] = useState<SortOption>(() => {
    const s = searchParams.get('sort') as SortOption | null
    return s && SORTS.some((o) => o.value === s) ? s : 'popular'
  })
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [categories, setCategories] = useState<Array<{ name: string; count: number }>>([])
  const [voting, setVoting] = useState<string | null>(null)
  const [previewId, setPreviewId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [showShareDialog, setShowShareDialog] = useState(false)
  const [editing, setEditing] = useState<CommunityCollection | null>(null)
  const [viewingItemsId, setViewingItemsId] = useState<string | null>(null)
  const [reporting, setReporting] = useState<{ id: string; name: string } | null>(null)
  const { alertDialog, showAlert, showConfirm, closeAlert } = useAlert()
  const searchQuery = useDebounce(searchInput, 350)

  const requestId = useRef(0)
  const skipFirstFetch = useRef(Boolean(initialData))
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  // Keep filters in the address so they can be shared and survive back/forward.
  // Only write when something changed, and keep any other parameters.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const set = (key: string, value: string) => (value ? params.set(key, value) : params.delete(key))
    set('q', searchQuery.trim())
    set('category', category)
    set('sort', sortBy !== 'popular' ? sortBy : '')
    const qs = params.toString()
    if (qs === window.location.search.replace(/^\?/, '')) return
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }, [searchQuery, category, sortBy, pathname, router])

  useEffect(() => {
    let cancelled = false
    fetch('/api/community-collections/categories', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.categories) setCategories(data.categories)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const fetchPage = useCallback(
    async (nextPage: number) => {
      // Only the newest request may write to state, so fast filter changes never show stale rows
      const id = ++requestId.current
      if (nextPage === 1) setLoading(true)
      else setLoadingMore(true)
      try {
        const params = new URLSearchParams({ sortBy, page: String(nextPage), limit: String(PAGE_SIZE), t: String(Date.now()) })
        if (searchQuery.trim()) params.set('search', searchQuery.trim())
        if (category) params.set('category', category)
        if (selectedTags.length) params.set('tags', selectedTags.join(','))
        const res = await fetch(`/api/community-collections?${params}`, { cache: 'no-store' })
        if (!res.ok) throw new Error()
        const data = await res.json()
        if (id !== requestId.current) return
        setCollections((prev) => {
          if (nextPage === 1) return data.collections
          const seen = new Set(prev.map((c) => c.id))
          return [...prev, ...data.collections.filter((c: CommunityCollection) => !seen.has(c.id))]
        })
        setHasMore(data.pagination.hasMore)
        setTotal(data.pagination.total || 0)
        setPage(nextPage)
        setFailed(false)
      } catch {
        if (id === requestId.current && nextPage === 1) setFailed(true)
      } finally {
        if (id === requestId.current) {
          setLoading(false)
          setLoadingMore(false)
        }
      }
    },
    [sortBy, searchQuery, category, selectedTags]
  )

  const reload = useCallback(() => fetchPage(1), [fetchPage])

  useEffect(() => {
    const isDefault = sortBy === 'popular' && !searchQuery && !category && selectedTags.length === 0
    if (skipFirstFetch.current && isDefault) {
      skipFirstFetch.current = false
      return
    }
    skipFirstFetch.current = false
    fetchPage(1)
  }, [fetchPage, sortBy, searchQuery, category, selectedTags])

  useEffect(() => {
    window.addEventListener('communityCollectionsUpdated', reload)
    return () => window.removeEventListener('communityCollectionsUpdated', reload)
  }, [reload])

  // Load the next page before the reader reaches the end
  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !hasMore || loading) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !loadingMore) fetchPage(page + 1)
      },
      { rootMargin: '800px 0px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore, loading, loadingMore, page, fetchPage])

  const handleVote = async (c: CommunityCollection) => {
    if (!session) {
      showAlert({ title: 'Sign in to like lists', message: 'Likes help others find the good ones.', type: 'info' })
      return
    }
    setVoting(c.id)
    // Show the new state at once and correct it from the server answer
    const liked = c.userVote === 'upvote'
    setCollections((prev) =>
      prev.map((x) => (x.id === c.id ? { ...x, userVote: liked ? null : 'upvote', upvotes: Math.max(0, (x.upvotes ?? 0) + (liked ? -1 : 1)) } : x))
    )
    try {
      const res = await fetch(`/api/community-collections/${c.id}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voteType: 'upvote' }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error)
      setCollections((prev) => prev.map((x) => (x.id === c.id ? { ...x, upvotes: data.upvotes, score: data.score, userVote: data.userVote } : x)))
    } catch (error) {
      setCollections((prev) => prev.map((x) => (x.id === c.id ? { ...x, userVote: c.userVote, upvotes: c.upvotes } : x)))
      showAlert({ title: 'Like not saved', message: (error as Error)?.message || 'Please try again.', type: 'error' })
    } finally {
      setVoting(null)
    }
  }

  const confirmAdd = async () => {
    if (!previewId) return
    setAdding(true)
    try {
      const res = await fetch(`/api/community-collections/${previewId}/add-to-account`, { method: 'POST', cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error)
      setPreviewId(null)
      window.dispatchEvent(new CustomEvent('collectionsUpdated'))
      const unlocked = data.newlyUnlockedAchievements?.length || 0
      showAlert({
        title: 'Added to your collections',
        message: `“${data.name || 'The list'}” is ready.${unlocked ? ` You also unlocked ${unlocked} ${unlocked === 1 ? 'achievement' : 'achievements'}.` : ''}`,
        type: 'success',
        confirmText: data.id ? 'Open it' : 'OK',
        showCancel: Boolean(data.id),
        cancelText: 'Keep browsing',
        onConfirm: () => data.id && router.push(`/collections/${data.id}`),
      })
    } catch (error) {
      showAlert({ title: 'Not added', message: (error as Error)?.message || 'The list could not be added. Please try again.', type: 'error' })
    } finally {
      setAdding(false)
    }
  }

  const handleDelete = async (c: CommunityCollection) => {
    const ok = await showConfirm({
      title: 'Delete this community list?',
      message: `“${c.name}” will no longer be visible to anyone. Collections people already added stay in their accounts.`,
      type: 'warning',
      confirmText: 'Delete',
      cancelText: 'Cancel',
    })
    if (!ok) return
    const previous = collections
    setCollections((prev) => prev.filter((x) => x.id !== c.id))
    setTotal((t) => Math.max(0, t - 1))
    try {
      const res = await fetch(`/api/community-collections/${c.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error)
    } catch (error) {
      setCollections(previous)
      setTotal((t) => t + 1)
      showAlert({ title: 'Not deleted', message: (error as Error)?.message || 'Please try again.', type: 'error' })
    }
  }

  const clearFilters = () => {
    setSearchInput('')
    setCategory('')
    setSelectedTags([])
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--text-secondary)]">Lists other collectors made and shared. Like the good ones so more people find them.</p>
        {session && (
          <button type="button" className={btn.primary} onClick={() => setShowShareDialog(true)}>
            <Users className="h-4 w-4" />
            Share one of yours
          </button>
        )}
      </div>

      <CategoryChips categories={categories} value={category} onChange={setCategory} />

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <SearchField value={searchInput} onChange={setSearchInput} placeholder="Search community lists" label="Search community lists" className="w-full sm:w-[320px]" />
        <div className="ml-auto flex items-center gap-2">
          <TagSelector selectedTags={selectedTags} onChange={setSelectedTags} label="Tags" allowCustom={false} compact />
          <SortSelect value={sortBy} onChange={setSortBy} options={SORTS} />
        </div>
      </div>

      {loading && collections.length === 0 ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-busy="true">
          <TileSkeletons count={8} className="h-[380px] rounded-3xl" />
        </div>
      ) : failed ? (
        <EmptyState
          title="The community lists did not load"
          actions={
            <button type="button" className={btn.ghost} onClick={reload}>
              Try again
            </button>
          }
        >
          Check your connection and try again.
        </EmptyState>
      ) : collections.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title={searchQuery || category || selectedTags.length ? 'No list matches' : 'No community lists yet'}
          actions={
            searchQuery || category || selectedTags.length ? (
              <button type="button" className={btn.ghost} onClick={clearFilters}>
                Clear filters
              </button>
            ) : (
              session && (
                <button type="button" className={btn.primary} onClick={() => setShowShareDialog(true)}>
                  Share the first one
                </button>
              )
            )
          }
        >
          {searchQuery || category || selectedTags.length ? 'Try another word or another category.' : 'Share one of your collections and others can add it with one click.'}
        </EmptyState>
      ) : (
        <>
          <p className={cn('mb-4 text-sm text-[var(--text-muted)] transition-opacity', loading && 'opacity-50')}>
            {total.toLocaleString()} {total === 1 ? 'list' : 'lists'}
          </p>
          <div className={cn('grid grid-cols-1 gap-5 transition-opacity sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4', loading && 'opacity-50')}>
            {collections.map((c) => {
              const isOwner = session?.user?.id === c.userId
              const liked = c.userVote === 'upvote'
              return (
                <CatalogCard
                  key={c.id}
                  name={c.name}
                  description={c.description}
                  category={c.category}
                  coverImage={c.coverImage}
                  coverImageFit={c.coverImageFit}
                  tags={c.tags}
                  itemCount={c._count?.items ?? c.items?.length ?? 0}
                  onOpen={() => setViewingItemsId(c.id)}
                  onTagClick={(tag) => setSelectedTags([tag])}
                  byline={<Author user={c.user} />}
                  footer={
                    <>
                      {session && !isOwner && (
                        <button type="button" className={btn.primary} onClick={() => setPreviewId(c.id)}>
                          <Plus className="h-4 w-4" />
                          Add
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleVote(c)}
                        disabled={voting === c.id}
                        aria-pressed={liked}
                        aria-label={liked ? `Unlike ${c.name}` : `Like ${c.name}`}
                        className={cn(btn.ghost, 'px-3.5', liked && 'border-[var(--info-color)] text-[var(--info-color)]')}
                      >
                        <Heart className={cn('h-4 w-4', liked && 'fill-current')} />
                        <span className="tabular-nums">{c.upvotes ?? 0}</span>
                      </button>
                      <OverflowMenu
                        entries={[
                          { label: 'See all items', icon: List, onClick: () => setViewingItemsId(c.id) },
                          ...(isOwner
                            ? [
                                { label: 'Edit details', icon: Edit, onClick: () => setEditing(c) },
                                { label: 'Delete from Community', icon: Trash2, onClick: () => handleDelete(c), danger: true },
                              ]
                            : session
                              ? [{ label: 'Report this list', icon: Flag, onClick: () => setReporting({ id: c.id, name: c.name }) }]
                              : []),
                        ]}
                      />
                    </>
                  }
                />
              )
            })}
            {loadingMore && <TileSkeletons count={4} className="h-[380px] rounded-3xl" />}
          </div>
          <div ref={sentinelRef} className="flex justify-center py-8 text-sm text-[var(--text-muted)]">
            {hasMore ? (
              <button type="button" className={btn.ghost} onClick={() => fetchPage(page + 1)} disabled={loadingMore}>
                {loadingMore ? 'Loading more…' : 'Show more'}
              </button>
            ) : (
              collections.length > PAGE_SIZE && `All ${total.toLocaleString()} lists shown`
            )}
          </div>
        </>
      )}

      {!session && (
        <p className="mt-2 text-center text-sm text-[var(--text-secondary)]">
          <Link href="/auth/signin" className="font-semibold text-[var(--text-primary)] underline underline-offset-4">
            Sign in
          </Link>{' '}
          to add lists to your account and like them.
        </p>
      )}

      <ShareToCommunityDialog open={showShareDialog} onOpenChange={setShowShareDialog} onSuccess={reload} />
      <EditCommunityCollectionDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        collection={editing}
        onSuccess={reload}
      />
      <ReportCollectionDialog
        open={reporting !== null}
        onOpenChange={(open) => !open && setReporting(null)}
        collectionId={reporting?.id || ''}
        collectionName={reporting?.name || ''}
        onReported={() => setReporting(null)}
      />
      {viewingItemsId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-auto bg-black/60 p-4"
          onClick={(e) => e.target === e.currentTarget && setViewingItemsId(null)}
        >
          <div role="dialog" aria-modal="true" className="max-h-[95vh] w-full max-w-6xl overflow-auto rounded-3xl bg-[var(--bg-primary)] p-6">
            <CommunityCollectionItemsManager collectionId={viewingItemsId} onBack={() => setViewingItemsId(null)} onUpdate={reload} />
          </div>
        </div>
      )}
      <AddCollectionPreviewDialog
        open={previewId !== null}
        onOpenChange={(open) => !open && !adding && setPreviewId(null)}
        collectionId={previewId || ''}
        collectionType="community"
        onConfirm={confirmAdd}
      />
      <AlertDialog
        open={alertDialog.open}
        onOpenChange={(open) => !open && closeAlert()}
        title={alertDialog.title}
        message={alertDialog.message}
        type={alertDialog.type}
        confirmText={alertDialog.confirmText}
        cancelText={alertDialog.cancelText}
        showCancel={alertDialog.showCancel}
        onConfirm={alertDialog.onConfirm}
        onCancel={alertDialog.onCancel}
      />
    </div>
  )
}

function Author({ user }: { user: CommunityCollection['user'] }) {
  const name = user.name || 'A collector'
  return (
    <Link
      href={`/profile/${user.id}`}
      onClick={(e) => e.stopPropagation()}
      className="inline-flex max-w-full items-center gap-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
    >
      {user.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.image} alt="" className="h-6 w-6 shrink-0 rounded-full object-cover" />
      ) : (
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-tertiary)] text-xs font-bold text-[var(--text-secondary)]">
          {name[0]?.toUpperCase()}
        </span>
      )}
      <span className="truncate">{name}</span>
      {user.badge && <span className="shrink-0">{getBadgeEmoji(user.badge)}</span>}
      {user.isVerified && <BadgeCheck className="h-4 w-4 shrink-0 text-[var(--info-color)]" aria-label="Verified account" />}
    </Link>
  )
}

type Entry = { label: string; icon: React.ComponentType<{ className?: string }>; onClick: () => void; danger?: boolean }

function OverflowMenu({ entries }: { entries: Entry[] }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onPress = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPress)
    document.addEventListener('touchstart', onPress)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPress)
      document.removeEventListener('touchstart', onPress)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  if (entries.length === 0) return null
  return (
    <div ref={ref} className="relative ml-auto">
      <button type="button" className={btn.icon} onClick={() => setOpen((v) => !v)} aria-label="More actions" aria-expanded={open}>
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute bottom-full right-0 z-30 mb-2 w-56 overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.35)]"
        >
          {entries.map(({ label, icon: Icon, onClick, danger }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                onClick()
              }}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-[var(--bg-tertiary)]',
                danger ? 'text-[var(--danger-color)]' : 'text-[var(--text-primary)]'
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
