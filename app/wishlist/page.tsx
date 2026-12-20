'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Check, CheckSquare, Copy, Globe, Heart, Lock, Pencil, Trash2, X } from 'lucide-react'
import AppShell from '@/components/AppShell'
import AlertDialog from '@/components/ui/alert-dialog'
import { PageHeader } from '@/components/ui/page-header'
import { EmptyState, SearchField, TileSkeletons, btn } from '@/components/ui/controls'
import { useAlert } from '@/hooks/useAlert'
import { cn } from '@/lib/utils'

interface WishlistItem {
  id: string
  itemId: string | null
  collectionId: string | null
  itemName: string
  itemNumber: number | null
  itemImage: string | null
  collectionName: string | null
  notes: string | null
  createdAt: string
  /** Comes from a collection with the automatic wishlist; not stored */
  auto?: boolean
}

interface Wishlist {
  id: string
  name: string
  description: string | null
  shareToken: string
  isPublic: boolean
  items: WishlistItem[]
}

type SortKey = 'recent' | 'collection'

export default function WishlistPage() {
  const { status } = useSession()
  const router = useRouter()
  const [wishlist, setWishlist] = useState<Wishlist | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [editingName, setEditingName] = useState(false)
  const [nameDraft, setNameDraft] = useState('')
  const [copied, setCopied] = useState(false)
  const [savingVisibility, setSavingVisibility] = useState(false)
  const [query, setQuery] = useState('')
  const [collectionFilter, setCollectionFilter] = useState('all')
  const [sortBy, setSortBy] = useState<SortKey>('collection')
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState<Set<string>>(new Set())
  const [origin, setOrigin] = useState('')
  const { alertDialog, showAlert, showConfirm, closeAlert } = useAlert()

  const fetchWishlist = useCallback(async () => {
    try {
      const res = await fetch('/api/wishlist', { cache: 'no-store' })
      if (!res.ok) throw new Error(String(res.status))
      const data: Wishlist = await res.json()
      setWishlist(data)
      setNameDraft(data.name || 'My Wishlist')
      setLoadFailed(false)
    } catch {
      setLoadFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    setOrigin(window.location.origin)
  }, [])

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/auth/signin')
    else if (status === 'authenticated') fetchWishlist()
  }, [status, router, fetchWishlist])

  useEffect(() => {
    const onUpdate = () => fetchWishlist()
    window.addEventListener('wishlist-updated', onUpdate)
    return () => window.removeEventListener('wishlist-updated', onUpdate)
  }, [fetchWishlist])

  const saveSettings = async (patch: Partial<Pick<Wishlist, 'name' | 'isPublic'>>) => {
    if (!wishlist) return false
    try {
      const res = await fetch('/api/wishlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: patch.name ?? wishlist.name,
          description: wishlist.description,
          isPublic: patch.isPublic ?? wishlist.isPublic,
        }),
      })
      if (!res.ok) throw new Error()
      const data = await res.json()
      setWishlist((w) => (w ? { ...w, ...data, items: w.items } : w))
      return true
    } catch {
      showAlert({ title: 'Not saved', message: 'Your change could not be saved. Please try again.', type: 'error' })
      return false
    }
  }

  const saveName = async () => {
    const name = nameDraft.trim()
    if (!name || name === wishlist?.name) {
      setEditingName(false)
      setNameDraft(wishlist?.name || 'My Wishlist')
      return
    }
    if (await saveSettings({ name })) setEditingName(false)
  }

  const toggleVisibility = async () => {
    if (!wishlist) return
    setSavingVisibility(true)
    await saveSettings({ isPublic: !wishlist.isPublic })
    setSavingVisibility(false)
  }

  const shareUrl = wishlist?.shareToken && origin ? `${origin}/wishlist/share/${wishlist.shareToken}` : ''

  const copyShareLink = async () => {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      showAlert({ title: 'Copy failed', message: 'Select the link and copy it by hand.', type: 'error' })
    }
  }

  const markBusy = (ids: string[], on: boolean) =>
    setBusy((prev) => {
      const next = new Set(prev)
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)))
      return next
    })

  /** Remove entries from the list right away and put them back if the server refuses. */
  const removeEntries = async (ids: string[]) => {
    if (!wishlist || ids.length === 0) return false
    const previous = wishlist.items
    setWishlist({ ...wishlist, items: previous.filter((i) => !ids.includes(i.id)) })
    try {
      const res = await fetch(`/api/wishlist/items?ids=${ids.map(encodeURIComponent).join(',')}`, { method: 'DELETE' })
      if (!res.ok) throw new Error()
      window.dispatchEvent(new CustomEvent('wishlist-changed'))
      return true
    } catch {
      setWishlist((w) => (w ? { ...w, items: previous } : w))
      showAlert({ title: 'Not removed', message: 'The items could not be removed. Please try again.', type: 'error' })
      return false
    }
  }

  const removeOne = async (entry: WishlistItem) => {
    if (entry.auto) {
      showAlert({
        title: 'On the list automatically',
        message: `“${entry.itemName}” is here because “${entry.collectionName}” puts its missing items on the wishlist. Turn that off in the collection’s menu, or tick the item off once you have it.`,
        type: 'info',
      })
      return
    }
    const ok = await showConfirm({
      title: 'Remove from wishlist?',
      message: `“${entry.itemName}” will be taken off your wishlist. It stays in its collection.`,
      type: 'warning',
      confirmText: 'Remove',
      cancelText: 'Keep it',
    })
    if (ok) removeEntries([entry.id])
  }

  const removeSelected = async () => {
    // Automatic entries can't be removed one by one; they leave when owned
    const autoIds = new Set(wishlist?.items.filter((i) => i.auto).map((i) => i.id))
    const ids = Array.from(selected).filter((id) => !autoIds.has(id))
    if (ids.length === 0) {
      showAlert({ title: 'On the list automatically', message: 'These items come from collections that put their missing items on the wishlist. Turn that off in the collection’s menu.', type: 'info' })
      return
    }
    const ok = await showConfirm({
      title: `Remove ${ids.length} ${ids.length === 1 ? 'item' : 'items'}?`,
      message: 'They will be taken off your wishlist. They stay in their collections.',
      type: 'warning',
      confirmText: 'Remove',
      cancelText: 'Keep them',
    })
    if (!ok) return
    if (await removeEntries(ids)) {
      setSelected(new Set())
      setSelecting(false)
    }
  }

  /** Found it: mark the item as owned in its collection and take it off the wishlist. */
  const markFound = async (entry: WishlistItem) => {
    if (!entry.itemId) return removeEntries([entry.id])
    markBusy([entry.id], true)
    try {
      const res = await fetch(`/api/items/${entry.itemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isOwned: true }),
      })
      if (!res.ok) throw new Error()
      await removeEntries([entry.id])
      window.dispatchEvent(new CustomEvent('collectionsUpdated'))
    } catch {
      showAlert({ title: 'Not saved', message: 'The item could not be marked as owned. Please try again.', type: 'error' })
    } finally {
      markBusy([entry.id], false)
    }
  }

  const toggleSelected = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const collectionsInList = useMemo(() => {
    const map = new Map<string, { name: string; count: number }>()
    wishlist?.items.forEach((i) => {
      const key = i.collectionId || 'none'
      const entry = map.get(key) || { name: i.collectionName || 'Other', count: 0 }
      entry.count++
      map.set(key, entry)
    })
    return Array.from(map, ([id, v]) => ({ id, ...v })).sort((a, b) => b.count - a.count)
  }, [wishlist])

  const visibleItems = useMemo(() => {
    if (!wishlist) return []
    const q = query.trim().toLowerCase()
    const list = wishlist.items.filter((i) => {
      if (collectionFilter !== 'all' && (i.collectionId || 'none') !== collectionFilter) return false
      if (!q) return true
      return [i.itemName, i.collectionName, i.notes, i.itemNumber?.toString()].join(' ').toLowerCase().includes(q)
    })
    if (sortBy === 'collection') {
      list.sort(
        (a, b) =>
          (a.collectionName || '').localeCompare(b.collectionName || '') ||
          (a.itemNumber ?? Number.MAX_SAFE_INTEGER) - (b.itemNumber ?? Number.MAX_SAFE_INTEGER) ||
          a.itemName.localeCompare(b.itemName)
      )
    } else {
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    }
    return list
  }, [wishlist, query, collectionFilter, sortBy])

  // Group by collection when sorted that way, so the list reads like a shopping list per series
  const groups = useMemo(() => {
    if (sortBy !== 'collection') return [{ key: 'all', name: '', items: visibleItems }]
    const out: Array<{ key: string; name: string; collectionId: string | null; items: WishlistItem[] }> = []
    visibleItems.forEach((i) => {
      const key = i.collectionId || 'none'
      let g = out.find((x) => x.key === key)
      if (!g) {
        g = { key, name: i.collectionName || 'Other', collectionId: i.collectionId, items: [] }
        out.push(g)
      }
      g.items.push(i)
    })
    return out
  }, [visibleItems, sortBy])

  if (status === 'loading' || loading) {
    return (
      <AppShell>
        <div aria-busy="true">
          <div className="mb-9 h-12 w-64 animate-pulse rounded-xl bg-[var(--bg-secondary)]" />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-7">
            <TileSkeletons count={10} className="aspect-[2/3]" />
          </div>
        </div>
      </AppShell>
    )
  }

  if (!wishlist) {
    return (
      <AppShell>
        <EmptyState
          title="Your wishlist did not load"
          actions={
            <button type="button" className={btn.ghost} onClick={() => { setLoading(true); fetchWishlist() }}>
              Try again
            </button>
          }
        >
          {loadFailed ? 'Check your connection and try again.' : 'Something went wrong on our side.'}
        </EmptyState>
      </AppShell>
    )
  }

  const count = wishlist.items.length

  return (
    <AppShell>
      <PageHeader
        eyebrow={count > 0 ? `${count} ${count === 1 ? 'item' : 'items'} to hunt for` : undefined}
        title={
          editingName ? (
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                saveName()
              }}
            >
              <label className="sr-only" htmlFor="wishlist-name">
                Wishlist name
              </label>
              <input
                id="wishlist-name"
                value={nameDraft}
                maxLength={100}
                onChange={(e) => setNameDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setEditingName(false)
                    setNameDraft(wishlist.name || 'My Wishlist')
                  }
                }}
                autoFocus
                className="min-w-0 flex-1 rounded-2xl bg-[var(--bg-secondary)] px-4 py-1 text-[inherit] font-[inherit] tracking-[inherit] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--border-hover)]"
              />
              <button type="submit" className={btn.icon} aria-label="Save name">
                <Check className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <span className="inline-flex items-center gap-3">
              {wishlist.name || 'My Wishlist'}
              <button
                type="button"
                onClick={() => setEditingName(true)}
                aria-label="Rename wishlist"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]"
              >
                <Pencil className="h-4 w-4" />
              </button>
            </span>
          )
        }
        description={wishlist.description || 'Everything you are still hunting for, across all your collections.'}
        actions={
          count > 0 &&
          (selecting ? (
            <>
              <span className="text-sm text-[var(--text-secondary)]">{selected.size} selected</span>
              <button
                type="button"
                className={btn.ghost}
                onClick={() => setSelected(selected.size === visibleItems.length ? new Set() : new Set(visibleItems.map((i) => i.id)))}
              >
                {selected.size === visibleItems.length && visibleItems.length > 0 ? 'Select none' : 'Select all'}
              </button>
              <button type="button" className={btn.danger} disabled={selected.size === 0} onClick={removeSelected}>
                <Trash2 className="h-4 w-4" />
                Remove
              </button>
              <button
                type="button"
                className={btn.icon}
                aria-label="Stop selecting"
                onClick={() => {
                  setSelecting(false)
                  setSelected(new Set())
                }}
              >
                <X className="h-4 w-4" />
              </button>
            </>
          ) : (
            <button type="button" className={btn.ghost} onClick={() => setSelecting(true)}>
              <CheckSquare className="h-4 w-4" />
              Select
            </button>
          ))
        }
      />

      {/* Sharing */}
      <section aria-label="Sharing" className="mb-8 flex flex-col gap-4 rounded-3xl bg-[var(--bg-secondary)] p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <span
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl',
              wishlist.isPublic ? 'bg-[var(--info-color)] text-white' : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'
            )}
          >
            {wishlist.isPublic ? <Globe className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              {wishlist.isPublic ? 'Anyone with the link can see this list' : 'Only you can see this list'}
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              {wishlist.isPublic
                ? 'Send it to friends and family before birthdays, or keep it open on your phone at a fair.'
                : 'Turn on sharing to get a link you can send to others.'}
            </p>
            {wishlist.isPublic && shareUrl && (
              <div className="mt-3 flex max-w-xl items-center gap-2">
                <input
                  readOnly
                  value={shareUrl}
                  aria-label="Share link"
                  onFocus={(e) => e.currentTarget.select()}
                  className="h-10 min-w-0 flex-1 rounded-full bg-[var(--bg-tertiary)] px-4 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--border-hover)]"
                />
                <button type="button" className={btn.ghost} onClick={copyShareLink}>
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            )}
          </div>
        </div>
        <button type="button" role="switch" aria-checked={wishlist.isPublic} onClick={toggleVisibility} disabled={savingVisibility} className={btn.ghost}>
          {wishlist.isPublic ? 'Stop sharing' : 'Share this list'}
        </button>
      </section>

      {count === 0 ? (
        <EmptyState
          icon={<Heart className="h-6 w-6" />}
          title="Nothing on your wishlist yet"
          actions={
            <Link href="/" className={btn.primary}>
              Go to your collections
            </Link>
          }
        >
          Open a collection, pick a missing item and choose Add to wishlist. It shows up here, grouped by collection.
        </EmptyState>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <SearchField value={query} onChange={setQuery} placeholder="Name, number or note" label="Search your wishlist" className="w-full sm:w-[300px]" />
            {collectionsInList.length > 1 && (
              <label className="flex h-10 items-center gap-2 rounded-full bg-[var(--bg-secondary)] pl-4 pr-2 text-sm text-[var(--text-secondary)]">
                <span className="sr-only">Collection</span>
                <select
                  value={collectionFilter}
                  onChange={(e) => setCollectionFilter(e.target.value)}
                  className="h-full max-w-[220px] bg-transparent pr-2 text-[var(--text-primary)] focus:outline-none"
                >
                  <option value="all">All collections</option>
                  {collectionsInList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.count})
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div role="group" aria-label="Order" className="ml-auto inline-flex gap-1 rounded-full bg-[var(--bg-secondary)] p-1">
              {(
                [
                  ['collection', 'By collection'],
                  ['recent', 'Recently added'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={sortBy === key}
                  onClick={() => setSortBy(key)}
                  className={cn(
                    'h-8 rounded-full px-3.5 text-sm font-medium transition-colors',
                    sortBy === key ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {visibleItems.length === 0 ? (
            <EmptyState
              title="Nothing matches"
              actions={
                <button type="button" className={btn.ghost} onClick={() => { setQuery(''); setCollectionFilter('all') }}>
                  Clear filters
                </button>
              }
            >
              Try another word or show all collections.
            </EmptyState>
          ) : (
            <div className="space-y-10">
              {groups.map((g) => (
                <section key={g.key} aria-label={g.name || 'Wishlist'}>
                  {g.name && (
                    <h2 className="mb-4 flex items-baseline gap-3">
                      {'collectionId' in g && g.collectionId ? (
                        <Link href={`/collections/${g.collectionId}`} className="font-display text-2xl font-bold tracking-[-0.02em] text-[var(--text-primary)] hover:underline">
                          {g.name}
                        </Link>
                      ) : (
                        <span className="font-display text-2xl font-bold tracking-[-0.02em] text-[var(--text-primary)]">{g.name}</span>
                      )}
                      <span className="text-sm text-[var(--text-muted)]">{g.items.length} wanted</span>
                    </h2>
                  )}
                  <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-7">
                    {g.items.map((entry) => (
                      <WishTile
                        key={entry.id}
                        entry={entry}
                        selecting={selecting}
                        selected={selected.has(entry.id)}
                        busy={busy.has(entry.id)}
                        onToggle={() => toggleSelected(entry.id)}
                        onFound={() => markFound(entry)}
                        onRemove={() => removeOne(entry)}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}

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
    </AppShell>
  )
}

function WishTile({
  entry,
  selecting,
  selected,
  busy,
  onToggle,
  onFound,
  onRemove,
}: {
  entry: WishlistItem
  selecting: boolean
  selected: boolean
  busy: boolean
  onToggle: () => void
  onFound: () => void
  onRemove: () => void
}) {
  const label = `${entry.itemNumber != null ? `No. ${entry.itemNumber}, ` : ''}${entry.itemName}`
  return (
    <div className={cn('group relative', busy && 'pointer-events-none opacity-60')}>
      <div
        className={cn(
          'relative aspect-[2/3] overflow-hidden rounded-2xl bg-[var(--bg-secondary)] transition-shadow',
          selected && 'ring-[3px] ring-[var(--accent-color)]'
        )}
      >
        {entry.itemImage ? (
          // Covers come from many hosts, so a plain img keeps them all working
          // eslint-disable-next-line @next/next/no-img-element
          <img src={entry.itemImage} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-3 text-center">
            {entry.itemNumber != null && (
              <span className="font-display text-3xl font-extrabold tracking-[-0.03em] text-[var(--text-secondary)]">{entry.itemNumber}</span>
            )}
            <span className="line-clamp-3 text-xs text-[var(--text-muted)]">{entry.itemName}</span>
          </div>
        )}

        {entry.auto && !selecting && (
          <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white" title="Missing in its collection, added automatically">
            Auto
          </span>
        )}
        {selecting ? (
          <button
            type="button"
            onClick={onToggle}
            aria-pressed={selected}
            aria-label={`Select ${label}`}
            className="absolute inset-0 flex items-start justify-end p-2"
          >
            <span
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full border-2',
                selected ? 'border-[var(--accent-color)] bg-[var(--accent-color)] text-[var(--accent-ink)]' : 'border-white/80 bg-black/30'
              )}
            >
              {selected && <Check className="h-4 w-4" strokeWidth={3} />}
            </span>
          </button>
        ) : (
          <div className="absolute inset-x-2 bottom-2 flex gap-1.5 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
            <button
              type="button"
              onClick={onFound}
              className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--accent-color)] text-xs font-bold text-[var(--accent-ink)] shadow-md"
              title={entry.itemId ? 'Mark as owned and take it off the wishlist' : 'Take it off the wishlist'}
            >
              <Check className="h-4 w-4" strokeWidth={3} />
              Got it
            </button>
            <button
              type="button"
              onClick={onRemove}
              aria-label={`Remove ${label} from wishlist`}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-primary)] text-[var(--text-primary)] shadow-md hover:text-[var(--danger-color)]"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
      <div className="mt-2.5 flex items-start gap-2 px-0.5">
        <p className="min-w-0 flex-1 line-clamp-2 text-sm font-medium leading-snug text-[var(--text-primary)]">{entry.itemName}</p>
        {entry.itemNumber != null && <span className="shrink-0 text-sm tabular-nums text-[var(--text-muted)]">No. {entry.itemNumber}</span>}
      </div>
      {entry.notes && <p className="mt-0.5 line-clamp-1 px-0.5 text-xs text-[var(--text-muted)]">{entry.notes}</p>}
    </div>
  )
}
