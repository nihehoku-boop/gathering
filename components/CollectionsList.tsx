'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Download,
  Edit,
  LayoutGrid,
  List,
  ListChecks,
  MoreHorizontal,
  Package,
  Pin,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  Users,
  UserX,
  PinOff,
} from 'lucide-react'
import { useDebounce } from '@/hooks/useDebounce'
import { parseTags, getTagColor } from '@/lib/tags'
import { cn } from '@/lib/utils'
import { useI18n } from '@/lib/i18n/client'
import CategoryIcon from './icons/CategoryIcon'
import CreateCollectionDialog from './CreateCollectionDialog'
import EditCollectionDialog from './EditCollectionDialog'
import ImportCollectionDialog from './ImportCollectionDialog'
import CollectionSyncDialog from './CollectionSyncDialog'
import TagSelector from '@/components/TagSelector'
import AlertDialog from './ui/alert-dialog'
import { useToast } from './Toaster'
import { PageHeader } from './ui/page-header'
import { EmptyState, SearchField, Segmented, TileSkeletons, btn } from './ui/controls'

interface Collection {
  id: string
  name: string
  description: string | null
  category: string | null
  template?: string | null
  folderId: string | null
  folder: { id: string; name: string } | null
  coverImage: string | null
  coverImageFit?: string | null
  tags: string
  recommendedCollectionId: string | null
  sharedToCommunityId: string | null
  lastSyncedAt: string | null
  _count: { items: number }
  items?: Array<{ isOwned: boolean }>
  ownedCount?: number
  createdAt?: string
  updatedAt?: string
  isPinned?: boolean
}

interface UpdateStatus {
  hasUpdate: boolean
  isCustomized: boolean
}

interface SearchResults {
  collections: Array<{ id: string; name: string; description?: string | null }>
  items: Array<{ id: string; name: string; number: number | null; collectionId: string; collectionName: string }>
  communityCollections: Array<{ id: string; name: string }>
}

type SortKey = 'custom' | 'recent' | 'name-asc' | 'progress-desc' | 'progress-asc' | 'items-desc' | 'date-new'
type StatusFilter = 'all' | 'progress' | 'complete' | 'new'
type ViewMode = 'grid' | 'list'

const SORT_LABELS: Record<SortKey, string> = {
  custom: 'Your order',
  recent: 'Recently changed',
  'name-asc': 'Name, A to Z',
  'progress-desc': 'Most complete',
  'progress-asc': 'Least complete',
  'items-desc': 'Most items',
  'date-new': 'Newest first',
}

const PREFS_KEY = 'colletro:collections-view'

/** Hosts whose images the Next optimiser cannot fetch. */
function skipOptimization(src: string) {
  const s = src.toLowerCase()
  return s.startsWith('/ltbcover/') || s.includes('localhost') || s.includes('tcgdx') || s.includes('tcgdex') || s.includes('ygoprodeck')
}

function ownedOf(c: Collection) {
  return c.ownedCount ?? c.items?.filter((i) => i.isOwned).length ?? 0
}

function progressOf(c: Collection) {
  const total = c._count?.items || 0
  return total === 0 ? 0 : Math.round((ownedOf(c) / total) * 100)
}

type AlertState = {
  open: boolean
  title: string
  message: string
  type?: 'success' | 'error' | 'info' | 'warning'
  onConfirm?: () => void
  onCancel?: () => void
  showCancel?: boolean
  confirmText?: string
  cancelText?: string
}

export default function CollectionsList() {
  const router = useRouter()
  const [collections, setCollections] = useState<Collection[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [showImportDialog, setShowImportDialog] = useState(false)
  const [showExportMenu, setShowExportMenu] = useState(false)
  const [editingCollection, setEditingCollection] = useState<Collection | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [folderFilter, setFolderFilter] = useState<string>('all')
  const [sortBy, setSortBy] = useState<SortKey>('custom')
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [prefsLoaded, setPrefsLoaded] = useState(false)
  const [showSortMenu, setShowSortMenu] = useState(false)
  const [searchResults, setSearchResults] = useState<SearchResults | null>(null)
  const [searchLoading, setSearchLoading] = useState(false)
  const [updateStatuses, setUpdateStatuses] = useState<Map<string, UpdateStatus>>(new Map())
  const [syncCollectionId, setSyncCollectionId] = useState<string | null>(null)
  const [syncingAll, setSyncingAll] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [spotlightCollectionId, setSpotlightCollectionId] = useState<string | null>(null)
  const [orderVersion, setOrderVersion] = useState(0)
  const toast = useToast()
  const [alertDialog, setAlertDialog] = useState<AlertState>({ open: false, title: '', message: '' })
  const sortMenuRef = useRef<HTMLDivElement>(null)
  const exportMenuRef = useRef<HTMLDivElement>(null)
  const checkedUpdatesRef = useRef<Set<string>>(new Set())
  const debouncedSearch = useDebounce(searchQuery, 300)

  const showAlert = useCallback((title: string, message: string, type: AlertState['type'] = 'info') => {
    setAlertDialog({ open: true, title, message, type })
  }, [])

  const fetchCollections = useCallback(async () => {
    try {
      const res = await fetch('/api/collections', { cache: 'no-store' })
      if (res.ok) {
        setCollections(await res.json())
      } else {
        const errorData = await res.json().catch(() => ({}))
        showAlert('Could not load your collections', errorData.error || `The server answered ${res.status}. Refresh the page to try again.`, 'error')
      }
    } catch {
      showAlert('Could not load your collections', 'Check your connection and refresh the page.', 'error')
    } finally {
      setLoading(false)
    }
  }, [showAlert])

  const fetchSettings = useCallback(() => {
    fetch('/api/user/profile')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data && setSpotlightCollectionId(data.spotlightCollectionId || null))
      .catch(() => {})
  }, [])

  // Restore view preferences, then keep them
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}')
      if (saved.sortBy && saved.sortBy in SORT_LABELS) setSortBy(saved.sortBy)
      if (saved.viewMode === 'list' || saved.viewMode === 'grid') setViewMode(saved.viewMode)
    } catch {}
    setPrefsLoaded(true)
  }, [])

  useEffect(() => {
    if (!prefsLoaded) return
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ sortBy, viewMode }))
    } catch {}
  }, [sortBy, viewMode, prefsLoaded])

  // Initial load and app-wide events
  useEffect(() => {
    fetchCollections()
    fetchSettings()

    const onSettings = (event: Event) => {
      const detail = (event as CustomEvent).detail
      if (detail?.spotlightCollectionId !== undefined) setSpotlightCollectionId(detail.spotlightCollectionId)
      else fetchSettings()
    }
    const onVisible = () => {
      if (!document.hidden) fetchSettings()
    }
    const onCreate = () => setShowCreateDialog(true)
    const onUpdated = () => fetchCollections()
    const onOrder = () => setOrderVersion((v) => v + 1)
    const onStorage = (e: StorageEvent) => {
      if (e.key?.startsWith('collectionOrder_')) onOrder()
    }

    window.addEventListener('settings-updated', onSettings)
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('onboarding:create-collection', onCreate)
    window.addEventListener('collectionsUpdated', onUpdated)
    window.addEventListener('collectionOrderChanged', onOrder)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('settings-updated', onSettings)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('onboarding:create-collection', onCreate)
      window.removeEventListener('collectionsUpdated', onUpdated)
      window.removeEventListener('collectionOrderChanged', onOrder)
      window.removeEventListener('storage', onStorage)
    }
  }, [fetchCollections, fetchSettings])

  // Check ready-made collections for updates once per collection, not on every re-render
  useEffect(() => {
    if (loading) return
    const pending = collections.filter((c) => c.recommendedCollectionId && !checkedUpdatesRef.current.has(c.id))
    if (pending.length === 0) return
    const timer = setTimeout(() => {
      pending.forEach(async (c) => {
        checkedUpdatesRef.current.add(c.id)
        try {
          const res = await fetch(`/api/collections/${c.id}/check-updates`)
          if (!res.ok) return
          const data = await res.json()
          setUpdateStatuses((prev) => new Map(prev).set(c.id, { hasUpdate: data.hasUpdate, isCustomized: data.isCustomized }))
        } catch {}
      })
    }, 500)
    return () => clearTimeout(timer)
  }, [collections, loading])

  // Item search across all collections
  useEffect(() => {
    const q = debouncedSearch.trim()
    if (q.length < 2) {
      setSearchResults(null)
      return
    }
    let cancelled = false
    setSearchLoading(true)
    fetch(`/api/search?q=${encodeURIComponent(q)}&limit=8`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled) setSearchResults(data)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setSearchLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [debouncedSearch])

  // Close the page menus on outside press or Escape
  useEffect(() => {
    if (!showSortMenu && !showExportMenu) return
    const onPress = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node
      if (showSortMenu && sortMenuRef.current && !sortMenuRef.current.contains(target)) setShowSortMenu(false)
      if (showExportMenu && exportMenuRef.current && !exportMenuRef.current.contains(target)) setShowExportMenu(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowSortMenu(false)
        setShowExportMenu(false)
      }
    }
    document.addEventListener('mousedown', onPress)
    document.addEventListener('touchstart', onPress)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPress)
      document.removeEventListener('touchstart', onPress)
      document.removeEventListener('keydown', onKey)
    }
  }, [showSortMenu, showExportMenu])

  const totals = useMemo(() => {
    const items = collections.reduce((n, c) => n + (c._count?.items || 0), 0)
    const owned = collections.reduce((n, c) => n + ownedOf(c), 0)
    return { items, owned, percent: items ? Math.round((owned / items) * 100) : 0 }
  }, [collections])

  const statusCounts = useMemo(() => {
    const counts = { all: collections.length, progress: 0, complete: 0, new: 0 }
    collections.forEach((c) => {
      if (progressOf(c) === 100 && c._count.items > 0) counts.complete++
      else if (ownedOf(c) === 0) counts.new++
      else counts.progress++
    })
    return counts
  }, [collections])

  const folders = useMemo(() => {
    const map = new Map<string, string>()
    collections.forEach((c) => {
      if (c.folder) map.set(c.folder.id, c.folder.name)
    })
    return Array.from(map, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))
  }, [collections])

  const visible = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = collections.filter((c) => {
      if (q) {
        const hay = [c.name, c.description, c.category, c.folder?.name, ...parseTags(c.tags)].join(' ').toLowerCase()
        if (!hay.includes(q)) return false
      }
      if (selectedTags.length && !parseTags(c.tags).some((t) => selectedTags.includes(t))) return false
      if (folderFilter === 'none' && c.folderId) return false
      if (folderFilter !== 'all' && folderFilter !== 'none' && c.folderId !== folderFilter) return false
      const complete = progressOf(c) === 100 && c._count.items > 0
      if (statusFilter === 'complete' && !complete) return false
      if (statusFilter === 'new' && (complete || ownedOf(c) !== 0)) return false
      if (statusFilter === 'progress' && (complete || ownedOf(c) === 0)) return false
      return true
    })

    const time = (s?: string) => new Date(s || 0).getTime()
    switch (sortBy) {
      case 'recent':
        list.sort((a, b) => time(b.updatedAt) - time(a.updatedAt))
        break
      case 'name-asc':
        list.sort((a, b) => a.name.localeCompare(b.name))
        break
      case 'progress-desc':
        list.sort((a, b) => progressOf(b) - progressOf(a))
        break
      case 'progress-asc':
        list.sort((a, b) => progressOf(a) - progressOf(b))
        break
      case 'items-desc':
        list.sort((a, b) => b._count.items - a._count.items)
        break
      case 'date-new':
        list.sort((a, b) => time(b.createdAt) - time(a.createdAt))
        break
      case 'custom': {
        // The order the user dragged in the sidebar, then everything else by name
        let order: string[] = []
        try {
          order = JSON.parse(localStorage.getItem('collectionOrder_noFolder') || '[]')
        } catch {}
        const rank = new Map(order.map((id, i) => [id, i]))
        list.sort((a, b) => {
          const ra = rank.get(a.id)
          const rb = rank.get(b.id)
          if (ra !== undefined && rb !== undefined) return ra - rb
          if (ra !== undefined) return -1
          if (rb !== undefined) return 1
          return a.name.localeCompare(b.name)
        })
        break
      }
    }
    // The pinned main collection always comes first
    const pinnedAt = list.findIndex((c) => c.isPinned)
    if (pinnedAt > 0) list.unshift(...list.splice(pinnedAt, 1))
    return list
    // orderVersion re-runs the sort when the sidebar order changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collections, searchQuery, selectedTags, folderFilter, statusFilter, sortBy, orderVersion])

  // The pinned main collection is the big card on top; otherwise the one chosen in the settings
  const spotlight = collections.find((c) => c.isPinned) ?? (spotlightCollectionId ? collections.find((c) => c.id === spotlightCollectionId) : undefined)
  const filtersActive = Boolean(searchQuery.trim() || selectedTags.length || folderFilter !== 'all' || statusFilter !== 'all')
  const gridCollections = spotlight && !filtersActive ? visible.filter((c) => c.id !== spotlight.id) : visible

  const clearFilters = () => {
    setSearchQuery('')
    setSelectedTags([])
    setFolderFilter('all')
    setStatusFilter('all')
  }

  const runAction = async (request: () => Promise<Response>, success: string, failure: string) => {
    try {
      const res = await request()
      if (res.ok) {
        await fetchCollections()
        window.dispatchEvent(new CustomEvent('collectionsUpdated'))
        showAlert('Done', success, 'success')
      } else {
        const error = await res.json().catch(() => ({}))
        await fetchCollections()
        showAlert('That did not work', error.error || failure, 'error')
      }
    } catch {
      showAlert('That did not work', failure, 'error')
    }
  }

  const confirm = (title: string, message: string, confirmText: string, type: AlertState['type'], onConfirm: () => void) =>
    setAlertDialog({ open: true, title, message, type, showCancel: true, confirmText, cancelText: 'Cancel', onConfirm })

  const handleDelete = (c: Collection) =>
    confirm(
      'Delete this collection?',
      `“${c.name}” and its ${c._count.items.toLocaleString()} items will be deleted. You cannot undo this.`,
      'Delete collection',
      'warning',
      () => {
        setCollections((prev) => prev.filter((x) => x.id !== c.id))
        runAction(() => fetch(`/api/collections/${c.id}`, { method: 'DELETE' }), 'The collection was deleted.', 'The collection could not be deleted.')
      }
    )

  const handleShare = (c: Collection) =>
    c.sharedToCommunityId
      ? confirm('Remove from Community?', 'Other collectors will no longer see this list.', 'Remove', 'warning', () =>
          runAction(
            () => fetch(`/api/collections/${c.id}/unshare-from-community`, { method: 'DELETE' }),
            'Removed from Community.',
            'It could not be removed from Community.'
          )
        )
      : confirm(
          'Share with the Community?',
          'Other collectors can see this list and add it to their own account. What you own stays private.',
          'Share',
          'info',
          () =>
            runAction(() => fetch(`/api/collections/${c.id}/share-to-community`, { method: 'POST' }), 'Shared with the Community.', 'It could not be shared.')
        )

  const handleSyncConfirm = async (preserveCustomizations: boolean) => {
    if (!syncCollectionId) return
    setSyncing(true)
    try {
      const res = await fetch(`/api/collections/${syncCollectionId}/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preserveCustomizations }),
      })
      if (res.ok) {
        setUpdateStatuses((prev) => new Map(prev).set(syncCollectionId, { hasUpdate: false, isCustomized: preserveCustomizations }))
        setSyncCollectionId(null)
        await fetchCollections()
        showAlert('Updated', 'The collection now matches the latest ready-made list.', 'success')
      } else {
        const error = await res.json().catch(() => ({}))
        showAlert('Update failed', error.error || 'The collection could not be updated.', 'error')
      }
    } catch {
      showAlert('Update failed', 'The collection could not be updated.', 'error')
    } finally {
      setSyncing(false)
    }
  }

  const outdated = collections.filter((c) => updateStatuses.get(c.id)?.hasUpdate)

  // Bring every ready-made collection up to date. Keeps the user's own changes, like the single update does when asked to.
  const handleSyncAll = async () => {
    if (!outdated.length) return
    setSyncingAll(true)
    let failed = 0
    for (const c of outdated) {
      try {
        const res = await fetch(`/api/collections/${c.id}/sync`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ preserveCustomizations: true }),
        })
        if (res.ok) setUpdateStatuses((prev) => new Map(prev).set(c.id, { hasUpdate: false, isCustomized: true }))
        else failed++
      } catch {
        failed++
      }
    }
    await fetchCollections()
    setSyncingAll(false)
    if (failed) showAlert('Some updates failed', `${failed} of ${outdated.length} collections could not be updated. Try again in a moment.`, 'error')
    else showAlert('All up to date', `${outdated.length} ${outdated.length === 1 ? 'collection has' : 'collections have'} the latest volumes now. Your own changes were kept.`, 'success')
  }

  const handlePin = async (c: Collection, pinned: boolean) => {
    try {
      const res = await fetch(`/api/collections/${c.id}/pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pinned }),
      })
      if (!res.ok) throw new Error()
      setCollections((prev) => prev.map((x) => ({ ...x, isPinned: x.id === c.id ? pinned : pinned ? false : x.isPinned })))
      window.dispatchEvent(new CustomEvent('collectionsUpdated'))
      toast.success(pinned ? `“${c.name}” is now your main collection` : 'No longer pinned')
    } catch {
      toast.error('Could not change the pin')
    }
  }

  const menuFor = (c: Collection): MenuEntry[] => [
    ...(updateStatuses.get(c.id)?.hasUpdate ? [{ label: 'Get the latest version', icon: RefreshCw, onClick: () => setSyncCollectionId(c.id) }] : []),
    c.isPinned
      ? { label: 'Unpin', icon: PinOff, onClick: () => handlePin(c, false) }
      : { label: 'Pin as main collection', icon: Pin, onClick: () => handlePin(c, true) },
    { label: 'Edit details', icon: Edit, onClick: () => setEditingCollection(c) },
    c.sharedToCommunityId
      ? { label: 'Remove from Community', icon: UserX, onClick: () => handleShare(c) }
      : { label: 'Share with Community', icon: Users, onClick: () => handleShare(c) },
    { label: 'Delete', icon: Trash2, onClick: () => handleDelete(c), danger: true },
  ]

  if (loading) {
    return (
      <div aria-busy="true">
        <div className="mb-9 h-12 w-72 animate-pulse rounded-xl bg-[var(--bg-secondary)]" />
        <div className="mb-7 h-24 animate-pulse rounded-3xl bg-[var(--bg-secondary)]" />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          <TileSkeletons count={8} className="h-[330px] rounded-3xl" />
        </div>
      </div>
    )
  }

  const itemHits = searchResults?.items ?? []

  return (
    <div>
      <PageHeader
        title="Your collections"
        description={
          collections.length > 0 ? (
            <>
              {collections.length} {collections.length === 1 ? 'collection' : 'collections'} with {totals.items.toLocaleString()} items.
            </>
          ) : undefined
        }
        actions={
          <>
            <button type="button" onClick={() => setShowImportDialog(true)} className={btn.icon} aria-label="Import collections" title="Import">
              <Upload className="h-4 w-4" />
            </button>
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => setShowExportMenu((v) => !v)}
                className={btn.icon}
                aria-label="Export all collections"
                aria-expanded={showExportMenu}
                title="Export"
                disabled={collections.length === 0}
              >
                <Download className="h-4 w-4" />
              </button>
              {showExportMenu && (
                <Menu className="right-0 w-60">
                  <MenuItem
                    onClick={() => {
                      window.open('/api/collections/export?format=csv', '_blank')
                      setShowExportMenu(false)
                    }}
                  >
                    Export everything as CSV
                  </MenuItem>
                  <MenuItem
                    onClick={() => {
                      window.open('/api/collections/export?format=json', '_blank')
                      setShowExportMenu(false)
                    }}
                  >
                    Export everything as JSON
                  </MenuItem>
                </Menu>
              )}
            </div>
            {outdated.length > 0 && (
              <button type="button" onClick={handleSyncAll} disabled={syncingAll} className={btn.ghost} title="Add new volumes and covers to every ready-made collection">
                <RefreshCw className={cn('h-4 w-4', syncingAll && 'animate-spin')} />
                {syncingAll ? 'Updating…' : `Update all (${outdated.length})`}
              </button>
            )}
            <NewCollectionButton onEmpty={() => setShowCreateDialog(true)} />
          </>
        }
      />

      {collections.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title="Start your first collection"
          actions={
            <>
              <button type="button" onClick={() => setShowCreateDialog(true)} className={btn.primary}>
                <Plus className="h-4 w-4" />
                New collection
              </button>
              <Link href="/series" className={btn.ghost}>
                <ListChecks className="h-4 w-4" />
                Pick a series
              </Link>
            </>
          }
        >
          Build one from scratch, or pick a ready-made list with every issue, card or volume already filled in.
        </EmptyState>
      ) : (
        <>
          {/* Overall progress */}
          <section aria-label="Overall progress" className="mb-7 flex items-center gap-5 rounded-3xl bg-[var(--bg-secondary)] px-5 py-4 sm:gap-7 sm:px-7 sm:py-5">
            <span className="font-display text-[44px] font-extrabold leading-none tracking-[-0.04em] text-[var(--text-primary)] tabular-nums sm:text-[56px]">
              {totals.percent}%
            </span>
            <div className="min-w-0 flex-1">
              <p className="mb-2.5 text-sm text-[var(--text-secondary)]">
                <span className="font-semibold text-[var(--text-primary)]">{totals.owned.toLocaleString()}</span> of {totals.items.toLocaleString()} items on your
                shelf, {(totals.items - totals.owned).toLocaleString()} still to find
              </p>
              <div className="h-2.5 overflow-hidden rounded-full bg-[var(--track-color)]">
                <div className="h-full rounded-full bg-[var(--accent-color)] transition-[width] duration-500" style={{ width: `${totals.percent}%` }} />
              </div>
            </div>
          </section>

          {spotlight && !filtersActive && <SpotlightCard collection={spotlight} onOpen={() => router.push(`/collections/${spotlight.id}`)} />}

          {/* Toolbar */}
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <SearchField
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Find a collection or an item"
              label="Search your collections and items"
              className="w-full sm:w-[320px]"
            />
            <Segmented<StatusFilter>
              label="Show"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'all', label: `All ${statusCounts.all}` },
                { value: 'progress', label: `In progress ${statusCounts.progress}` },
                { value: 'complete', label: `Complete ${statusCounts.complete}` },
                { value: 'new', label: `Not started ${statusCounts.new}` },
              ]}
            />
            <div className="ml-auto flex items-center gap-2">
              <TagSelector selectedTags={selectedTags} onChange={setSelectedTags} label="Tags" allowCustom={false} compact />
              <div className="relative" ref={sortMenuRef}>
                <button type="button" onClick={() => setShowSortMenu((v) => !v)} className={btn.ghost} aria-expanded={showSortMenu}>
                  {SORT_LABELS[sortBy]}
                  <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
                </button>
                {showSortMenu && (
                  <Menu className="right-0 w-56">
                    {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
                      <MenuItem
                        key={key}
                        active={sortBy === key}
                        onClick={() => {
                          setSortBy(key)
                          setShowSortMenu(false)
                        }}
                      >
                        {SORT_LABELS[key]}
                      </MenuItem>
                    ))}
                  </Menu>
                )}
              </div>
              <div role="group" aria-label="Layout" className="inline-flex rounded-full bg-[var(--bg-secondary)] p-1">
                {(
                  [
                    ['grid', LayoutGrid, 'Covers'],
                    ['list', List, 'List'],
                  ] as const
                ).map(([mode, Icon, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setViewMode(mode)}
                    aria-pressed={viewMode === mode}
                    aria-label={label}
                    title={label}
                    className={cn(
                      'flex h-8 w-8 items-center justify-center rounded-full transition-colors',
                      viewMode === mode ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {folders.length > 0 && (
            <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Folder">
              {[{ id: 'all', name: 'All folders' }, ...folders, { id: 'none', name: 'Not in a folder' }].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={folderFilter === f.id}
                  onClick={() => setFolderFilter(f.id)}
                  className={cn(
                    'h-8 rounded-full border px-3 text-sm transition-colors',
                    folderFilter === f.id
                      ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                      : 'border-[var(--border-color)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]'
                  )}
                >
                  {f.name}
                </button>
              ))}
            </div>
          )}

          {/* Items that match the search, from every collection */}
          {debouncedSearch.trim().length >= 2 && (searchLoading || itemHits.length > 0) && (
            <section aria-label="Matching items" className="mb-7 rounded-3xl bg-[var(--bg-secondary)] p-4 sm:p-5">
              <h2 className="mb-3 px-3 text-sm font-semibold text-[var(--text-secondary)]">
                {searchLoading ? 'Looking through your items…' : `Items matching “${debouncedSearch.trim()}”`}
              </h2>
              <ul className="grid gap-1 sm:grid-cols-2">
                {itemHits.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/collections/${item.collectionId}`}
                      className="flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-[var(--bg-tertiary)]"
                    >
                      {item.number != null && (
                        <span className="w-14 shrink-0 font-display text-sm font-bold tabular-nums text-[var(--text-secondary)]">No. {item.number}</span>
                      )}
                      <span className="min-w-0 flex-1 truncate text-[var(--text-primary)]">{item.name}</span>
                      <span className="max-w-[40%] shrink-0 truncate text-sm text-[var(--text-muted)]">{item.collectionName}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {gridCollections.length === 0 ? (
            <EmptyState
              title="No collection matches"
              actions={
                <button type="button" onClick={clearFilters} className={btn.ghost}>
                  Clear filters
                </button>
              }
            >
              {itemHits.length > 0 ? 'Some items match, though. They are listed above.' : 'Try another word or clear the filters.'}
            </EmptyState>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {gridCollections.map((c) => (
                <CollectionCard
                  key={c.id}
                  collection={c}
                  update={updateStatuses.get(c.id)}
                  menu={menuFor(c)}
                  onOpen={() => router.push(`/collections/${c.id}`)}
                  onTagClick={(tag) => setSelectedTags([tag])}
                />
              ))}
            </div>
          ) : (
            <div className="overflow-hidden rounded-3xl bg-[var(--bg-secondary)]">
              {gridCollections.map((c, i) => (
                <CollectionRow
                  key={c.id}
                  collection={c}
                  update={updateStatuses.get(c.id)}
                  menu={menuFor(c)}
                  first={i === 0}
                  onOpen={() => router.push(`/collections/${c.id}`)}
                />
              ))}
            </div>
          )}

          {filtersActive && gridCollections.length > 0 && (
            <p className="mt-6 text-center text-sm text-[var(--text-muted)]">
              Showing {gridCollections.length} of {collections.length} collections.{' '}
              <button type="button" onClick={clearFilters} className="font-medium text-[var(--text-primary)] underline underline-offset-4">
                Show all
              </button>
            </p>
          )}
        </>
      )}

      <CreateCollectionDialog open={showCreateDialog} onOpenChange={setShowCreateDialog} onSuccess={fetchCollections} />
      <ImportCollectionDialog open={showImportDialog} onOpenChange={setShowImportDialog} onSuccess={fetchCollections} />
      <EditCollectionDialog
        open={editingCollection !== null}
        onOpenChange={(open) => !open && setEditingCollection(null)}
        collection={editingCollection}
        onSuccess={fetchCollections}
      />
      <CollectionSyncDialog
        open={syncCollectionId !== null}
        onOpenChange={(open) => !open && setSyncCollectionId(null)}
        isCustomized={(syncCollectionId ? updateStatuses.get(syncCollectionId)?.isCustomized : false) || false}
        onConfirm={handleSyncConfirm}
        loading={syncing}
      />
      <AlertDialog
        open={alertDialog.open}
        onOpenChange={(open) => setAlertDialog((a) => ({ ...a, open }))}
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

/* ---------- pieces ---------- */

type MenuEntry = { label: string; icon: React.ComponentType<{ className?: string }>; onClick: () => void; danger?: boolean }

function Menu({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      role="menu"
      className={cn(
        'absolute top-full z-30 mt-2 overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.35)]',
        className
      )}
    >
      {children}
    </div>
  )
}

function MenuItem({ children, onClick, active, danger }: { children: React.ReactNode; onClick: () => void; active?: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-[var(--bg-tertiary)]',
        danger ? 'text-[var(--danger-color)]' : 'text-[var(--text-primary)]'
      )}
    >
      {children}
      {active && <Check className="ml-auto h-4 w-4 text-[var(--accent-text)]" />}
    </button>
  )
}

/** "New collection" with a choice: a ready series with every volume, or an empty collection */
function NewCollectionButton({ onEmpty }: { onEmpty: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { messages } = useI18n()
  const T = messages.newCollection
  useEffect(() => {
    if (!open) return
    const onPress = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onPress)
    document.addEventListener('touchstart', onPress)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPress)
      document.removeEventListener('touchstart', onPress)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const choice = 'flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-[var(--bg-tertiary)]'
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} className={btn.primary}>
        <Plus className="h-4 w-4" />
        {T.button}
        <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-12 z-50 w-72 rounded-[20px] bg-[var(--bg-secondary)] p-2 shadow-2xl ring-1 ring-[var(--border-hover)]">
          <Link href="/series" role="menuitem" className={choice} onClick={() => setOpen(false)}>
            <ListChecks className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-text)]" />
            <span>
              <span className="block text-sm font-semibold text-[var(--text-primary)]">{T.series}</span>
              <span className="block text-xs text-[var(--text-muted)]">{T.seriesHint}</span>
            </span>
          </Link>
          <button
            type="button"
            role="menuitem"
            className={choice}
            onClick={() => {
              setOpen(false)
              onEmpty()
            }}
          >
            <Plus className="mt-0.5 h-5 w-5 shrink-0 text-[var(--text-secondary)]" />
            <span>
              <span className="block text-sm font-semibold text-[var(--text-primary)]">{T.empty}</span>
              <span className="block text-xs text-[var(--text-muted)]">{T.emptyHint}</span>
            </span>
          </button>
        </div>
      )}
    </div>
  )
}

function CardMenu({ entries }: { entries: MenuEntry[] }) {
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

  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Collection actions"
        aria-expanded={open}
        className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
      >
        <MoreHorizontal className="h-5 w-5" />
      </button>
      {open && (
        <Menu className="right-0 w-60">
          {entries.map(({ label, icon: Icon, onClick, danger }) => (
            <MenuItem
              key={label}
              danger={danger}
              onClick={() => {
                setOpen(false)
                onClick()
              }}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </MenuItem>
          ))}
        </Menu>
      )}
    </div>
  )
}

function Cover({ collection, className, sizes }: { collection: Collection; className?: string; sizes: string }) {
  if (!collection.coverImage) {
    const initials = collection.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('')
    return (
      <div className={cn('flex items-center justify-center bg-[var(--bg-tertiary)]', className)}>
        <span className="font-display text-4xl font-extrabold tracking-[-0.04em] text-[var(--text-muted)]">{initials}</span>
      </div>
    )
  }
  const contain = collection.coverImageFit === 'contain'
  const unoptimized = skipOptimization(collection.coverImage)
  return (
    <div className={cn('relative overflow-hidden bg-[var(--bg-tertiary)]', className)}>
      {contain && (
        <Image src={collection.coverImage} alt="" fill sizes={sizes} aria-hidden className="scale-125 object-cover opacity-40 blur-xl" unoptimized={unoptimized} />
      )}
      <Image
        src={collection.coverImage}
        alt=""
        fill
        sizes={sizes}
        className={cn('transition-transform duration-300 group-hover:scale-[1.03]', contain ? 'object-contain p-3' : 'object-cover')}
        unoptimized={unoptimized}
      />
    </div>
  )
}

function Badges({ collection, update }: { collection: Collection; update?: UpdateStatus }) {
  const pill = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium'
  return (
    <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
      {collection.category && (
        <span className={cn(pill, 'bg-[var(--bg-primary)] text-[var(--text-primary)]')}>
          <CategoryIcon category={collection.category} className="h-3 w-3" />
          {collection.category}
        </span>
      )}
      {update?.hasUpdate && (
        <span className={cn(pill, 'bg-[var(--info-color)] font-semibold text-white')}>
          {update.isCustomized ? <AlertTriangle className="h-3 w-3" /> : <RefreshCw className="h-3 w-3" />}
          Update
        </span>
      )}
      {collection.sharedToCommunityId && (
        <span className={cn(pill, 'bg-[var(--bg-primary)] text-[var(--text-primary)]')}>
          <Users className="h-3 w-3" />
          Shared
        </span>
      )}
    </div>
  )
}

function CollectionCard({
  collection: c,
  update,
  menu,
  onOpen,
  onTagClick,
}: {
  collection: Collection
  update?: UpdateStatus
  menu: MenuEntry[]
  onOpen: () => void
  onTagClick: (tag: string) => void
}) {
  const progress = progressOf(c)
  const owned = ownedOf(c)
  const complete = progress === 100 && c._count.items > 0
  const tags = parseTags(c.tags)

  return (
    <article
      onClick={onOpen}
      className="group flex cursor-pointer flex-col overflow-hidden rounded-3xl bg-[var(--bg-secondary)] transition-colors hover:bg-[var(--bg-tertiary)]"
    >
      <div className="relative">
        <Cover collection={c} className="aspect-[16/10] w-full" sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw" />
        <Badges collection={c} update={update} />
        {complete && (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-[var(--accent-color)] px-2.5 py-1 text-xs font-bold text-[var(--accent-ink)]">
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
            Complete
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-1 flex items-start gap-2">
          <h2 className="min-w-0 flex-1">
            <Link
              href={`/collections/${c.id}`}
              onClick={(e) => e.stopPropagation()}
              className="line-clamp-2 font-display text-[21px] font-bold leading-[1.15] tracking-[-0.02em] text-[var(--text-primary)] focus:outline-none focus-visible:underline"
            >
              {c.name}
            </Link>
          </h2>
          <CardMenu entries={menu} />
        </div>
        <p className="mb-4 truncate text-sm text-[var(--text-muted)]">
          {c.folder ? `${c.folder.name}, ` : ''}
          {c._count.items.toLocaleString()} {c._count.items === 1 ? 'item' : 'items'}
        </p>

        {tags.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-1.5">
            {tags.slice(0, 3).map((tag) => {
              const colors = getTagColor(tag)
              return (
                <button
                  key={tag}
                  type="button"
                  title={`Show collections tagged ${tag}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onTagClick(tag)
                  }}
                  className="rounded-md border px-2 py-0.5 text-xs"
                  style={{ backgroundColor: colors.bg, color: colors.text, borderColor: colors.border }}
                >
                  {tag}
                </button>
              )
            })}
            {tags.length > 3 && <span className="px-1 py-0.5 text-xs text-[var(--text-muted)]">+{tags.length - 3}</span>}
          </div>
        )}

        <div className="mt-auto">
          <div className="mb-2 flex items-end justify-between gap-3">
            <span className="text-sm text-[var(--text-secondary)]">
              <span className="font-semibold text-[var(--text-primary)]">{owned.toLocaleString()}</span> owned, {(c._count.items - owned).toLocaleString()} missing
            </span>
            <span className="font-display text-[28px] font-extrabold leading-none tracking-[-0.03em] text-[var(--text-primary)] tabular-nums">{progress}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[var(--track-color)]">
            <div className="h-full rounded-full bg-[var(--accent-color)]" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>
    </article>
  )
}

function CollectionRow({
  collection: c,
  update,
  menu,
  first,
  onOpen,
}: {
  collection: Collection
  update?: UpdateStatus
  menu: MenuEntry[]
  first: boolean
  onOpen: () => void
}) {
  const progress = progressOf(c)
  const owned = ownedOf(c)
  return (
    <div
      onClick={onOpen}
      className={cn(
        'group flex cursor-pointer items-center gap-4 px-4 py-3 transition-colors hover:bg-[var(--bg-tertiary)] sm:px-5',
        !first && 'border-t border-[var(--border-color)]'
      )}
    >
      <Cover collection={c} className="h-14 w-14 shrink-0 rounded-xl" sizes="56px" />
      <div className="min-w-0 flex-1">
        <Link
          href={`/collections/${c.id}`}
          onClick={(e) => e.stopPropagation()}
          className="block truncate font-display text-[17px] font-bold tracking-[-0.01em] text-[var(--text-primary)]"
        >
          {c.name}
        </Link>
        <p className="truncate text-sm text-[var(--text-muted)]">
          {[c.category, c.folder?.name, `${c._count.items.toLocaleString()} items`].filter(Boolean).join(', ')}
          {update?.hasUpdate && <span className="ml-2 font-medium text-[var(--info-color)]">Update available</span>}
        </p>
      </div>
      <div className="hidden w-[220px] shrink-0 md:block">
        <div className="mb-1.5 text-right text-xs text-[var(--text-muted)]">
          {owned.toLocaleString()} of {c._count.items.toLocaleString()}
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-[var(--track-color)]">
          <div className="h-full rounded-full bg-[var(--accent-color)]" style={{ width: `${progress}%` }} />
        </div>
      </div>
      <span className="w-14 shrink-0 text-right font-display text-xl font-extrabold tabular-nums text-[var(--text-primary)]">{progress}%</span>
      <CardMenu entries={menu} />
    </div>
  )
}

function SpotlightCard({ collection: c, onOpen }: { collection: Collection; onOpen: () => void }) {
  const progress = progressOf(c)
  const missing = c._count.items - ownedOf(c)
  return (
    <section
      aria-label="Pinned collection"
      onClick={onOpen}
      className="group mb-7 grid cursor-pointer overflow-hidden rounded-3xl bg-[var(--bg-secondary)] transition-colors hover:bg-[var(--bg-tertiary)] sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
    >
      <Cover collection={c} className="aspect-[16/9] w-full sm:aspect-auto sm:h-full sm:min-h-[220px]" sizes="(max-width: 640px) 100vw, 40vw" />
      <div className="flex flex-col p-6 sm:p-8">
        <span className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
          <Pin className="h-4 w-4" />
          Pinned
        </span>
        <h2 className="font-display text-[30px] font-extrabold leading-[1.05] tracking-[-0.03em] text-[var(--text-primary)] sm:text-[36px]">{c.name}</h2>
        {c.description && <p className="mt-2 line-clamp-2 text-[var(--text-secondary)]">{c.description}</p>}
        <div className="mt-auto pt-6">
          <div className="mb-2.5 flex items-end gap-4">
            <span className="font-display text-[48px] font-extrabold leading-none tracking-[-0.04em] text-[var(--text-primary)] tabular-nums">{progress}%</span>
            <span className="pb-1 text-sm text-[var(--text-secondary)]">
              {missing === 0 ? 'Every item is on your shelf.' : `${missing.toLocaleString()} still missing`}
            </span>
            <span className={cn(btn.ghost, 'ml-auto hidden sm:inline-flex')}>
              Open
              <ArrowRight className="h-4 w-4" />
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[var(--track-color)]">
            <div className="h-full rounded-full bg-[var(--accent-color)]" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>
    </section>
  )
}
