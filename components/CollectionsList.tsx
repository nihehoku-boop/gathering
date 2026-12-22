'use client'

import { COMMUNITY_ENABLED } from '@/lib/features'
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
import SeriesImportDialog from './SeriesImportDialog'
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

const SORT_LABELS = {
  custom: 'sortCustom',
  recent: 'sortRecent',
  'name-asc': 'sortName',
  'progress-desc': 'sortMost',
  'progress-asc': 'sortLeast',
  'items-desc': 'sortItems',
  'date-new': 'sortNew',
} as const satisfies Record<SortKey, string>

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
  const L = useI18n().messages.colList
  const router = useRouter()
  const [collections, setCollections] = useState<Collection[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [showImportDialog, setShowImportDialog] = useState(false)
  const [showSeriesImport, setShowSeriesImport] = useState(false)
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
        showAlert(L.loadFailed, errorData.error || L.loadFailedStatus.replace('{status}', String(res.status)), 'error')
      }
    } catch {
      showAlert(L.loadFailed, L.loadFailedNet, 'error')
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
        showAlert(L.done, success, 'success')
      } else {
        const error = await res.json().catch(() => ({}))
        await fetchCollections()
        showAlert(L.failed, error.error || failure, 'error')
      }
    } catch {
      showAlert(L.failed, failure, 'error')
    }
  }

  const confirm = (title: string, message: string, confirmText: string, type: AlertState['type'], onConfirm: () => void) =>
    setAlertDialog({ open: true, title, message, type, showCancel: true, confirmText, cancelText: L.cancel, onConfirm })

  const handleDelete = (c: Collection) =>
    confirm(
      L.deleteTitle,
      L.deleteBody.replace('{name}', c.name).replace('{n}', c._count.items.toLocaleString()),
      L.deleteCollection,
      'warning',
      () => {
        setCollections((prev) => prev.filter((x) => x.id !== c.id))
        runAction(() => fetch(`/api/collections/${c.id}`, { method: 'DELETE' }), L.deleted, L.deleteFailed)
      }
    )

  const handleShare = (c: Collection) =>
    c.sharedToCommunityId
      ? confirm(L.unshareTitle, L.unshareBody, L.remove, 'warning', () =>
          runAction(
            () => fetch(`/api/collections/${c.id}/unshare-from-community`, { method: 'DELETE' }),
            L.unshared,
            L.unshareFailed
          )
        )
      : confirm(
          L.shareTitle,
          L.shareBody,
          L.share,
          'info',
          () =>
            runAction(() => fetch(`/api/collections/${c.id}/share-to-community`, { method: 'POST' }), L.shared, L.shareFailed)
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
        showAlert(L.updated, L.updatedBody, 'success')
      } else {
        const error = await res.json().catch(() => ({}))
        showAlert(L.updateFailedTitle, error.error || L.updateFailed, 'error')
      }
    } catch {
      showAlert(L.updateFailedTitle, L.updateFailed, 'error')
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
    if (failed) showAlert(L.someFailed, L.someFailedBody.replace('{failed}', String(failed)).replace('{n}', String(outdated.length)), 'error')
    else showAlert(L.allUpToDate, L.allUpToDateBody.replace('{n}', String(outdated.length)), 'success')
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
      toast.success(pinned ? L.pinned.replace('{name}', c.name) : L.unpinned)
    } catch {
      toast.error(L.pinFailed)
    }
  }

  const menuFor = (c: Collection): MenuEntry[] => [
    ...(updateStatuses.get(c.id)?.hasUpdate ? [{ label: L.getLatest, icon: RefreshCw, onClick: () => setSyncCollectionId(c.id) }] : []),
    c.isPinned
      ? { label: L.unpin, icon: PinOff, onClick: () => handlePin(c, false) }
      : { label: L.pin, icon: Pin, onClick: () => handlePin(c, true) },
    { label: L.editDetails, icon: Edit, onClick: () => setEditingCollection(c) },
    // While Community is hidden, people can still take a list back but not share a new one
    ...(c.sharedToCommunityId
      ? [{ label: L.unshare, icon: UserX, onClick: () => handleShare(c) }]
      : COMMUNITY_ENABLED
        ? [{ label: L.shareMenu, icon: Users, onClick: () => handleShare(c) }]
        : []),
    { label: L.delete, icon: Trash2, onClick: () => handleDelete(c), danger: true },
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
        title={L.title}
        description={
          collections.length > 0 ? (
            <>
              {(collections.length === 1 ? L.summaryOne : L.summaryN).replace('{n}', String(collections.length)).replace('{items}', totals.items.toLocaleString())}
            </>
          ) : undefined
        }
        actions={
          <>
            <button type="button" onClick={() => setShowSeriesImport(true)} className={btn.icon} aria-label={L.import} title={L.importShort}>
              <Upload className="h-4 w-4" />
            </button>
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => setShowExportMenu((v) => !v)}
                className={btn.icon}
                aria-label={L.exportAll}
                aria-expanded={showExportMenu}
                title={L.export}
                disabled={collections.length === 0}
              >
                <Download className="h-4 w-4" />
              </button>
              {showExportMenu && (
                <Menu className="right-0 w-60">
                  <MenuItem
                    onClick={() => {
                      window.open('/api/collections/export?format=list', '_blank')
                      setShowExportMenu(false)
                    }}
                  >
                    {L.exportList}
                  </MenuItem>
                  <MenuItem
                    onClick={() => {
                      window.open('/api/collections/export?format=missing', '_blank')
                      setShowExportMenu(false)
                    }}
                  >
                    {L.exportMissing}
                  </MenuItem>
                  <MenuItem
                    onClick={() => {
                      window.open('/api/collections/export?format=csv', '_blank')
                      setShowExportMenu(false)
                    }}
                  >
                    {L.exportCsv}
                  </MenuItem>
                  <MenuItem
                    onClick={() => {
                      window.open('/api/collections/export?format=json', '_blank')
                      setShowExportMenu(false)
                    }}
                  >
                    {L.exportJson}
                  </MenuItem>
                </Menu>
              )}
            </div>
            {outdated.length > 0 && (
              <button type="button" onClick={handleSyncAll} disabled={syncingAll} className={btn.ghost} title={L.syncAllHint}>
                <RefreshCw className={cn('h-4 w-4', syncingAll && 'animate-spin')} />
                {syncingAll ? L.updating : L.syncAll.replace('{n}', String(outdated.length))}
              </button>
            )}
            <NewCollectionButton onEmpty={() => setShowCreateDialog(true)} />
          </>
        }
      />

      {collections.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title={L.emptyTitle}
          actions={
            <>
              <button type="button" onClick={() => setShowCreateDialog(true)} className={btn.primary}>
                <Plus className="h-4 w-4" />
                {L.newCollection}
              </button>
              <Link href="/series" className={btn.ghost}>
                <ListChecks className="h-4 w-4" />
                {L.pickSeries}
              </Link>
              <button type="button" onClick={() => setShowSeriesImport(true)} className={btn.ghost}>
                <Upload className="h-4 w-4" />
                {L.importList}
              </button>
            </>
          }
        >
          {L.emptyBody}
        </EmptyState>
      ) : (
        <>
          {/* Overall progress */}
          <section aria-label={L.overall} className="mb-7 flex items-center gap-5 rounded-3xl bg-[var(--bg-secondary)] px-5 py-4 sm:gap-7 sm:px-7 sm:py-5">
            <span className="font-display text-[44px] font-extrabold leading-none tracking-[-0.04em] text-[var(--text-primary)] tabular-nums sm:text-[56px]">
              {totals.percent}%
            </span>
            <div className="min-w-0 flex-1">
              <p className="mb-2.5 text-sm text-[var(--text-secondary)]">
                {L.overallText.replace('{owned}', totals.owned.toLocaleString()).replace('{total}', totals.items.toLocaleString()).replace('{missing}', (totals.items - totals.owned).toLocaleString())}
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
              placeholder={L.searchPlaceholder}
              label={L.searchLabel}
              className="w-full sm:w-[320px]"
            />
            <Segmented<StatusFilter>
              label={L.show}
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'all', label: L.fAll.replace('{n}', String(statusCounts.all)) },
                { value: 'progress', label: L.fProgress.replace('{n}', String(statusCounts.progress)) },
                { value: 'complete', label: L.fComplete.replace('{n}', String(statusCounts.complete)) },
                { value: 'new', label: L.fNew.replace('{n}', String(statusCounts.new)) },
              ]}
            />
            <div className="ml-auto flex items-center gap-2">
              <TagSelector selectedTags={selectedTags} onChange={setSelectedTags} label={L.tags} allowCustom={false} compact />
              <div className="relative" ref={sortMenuRef}>
                <button type="button" onClick={() => setShowSortMenu((v) => !v)} className={btn.ghost} aria-expanded={showSortMenu}>
                  {L[SORT_LABELS[sortBy]]}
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
                        {L[SORT_LABELS[key]]}
                      </MenuItem>
                    ))}
                  </Menu>
                )}
              </div>
              <div role="group" aria-label={L.layout} className="inline-flex rounded-full bg-[var(--bg-secondary)] p-1">
                {(
                  [
                    ['grid', LayoutGrid, L.covers],
                    ['list', List, L.list],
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
            <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label={L.folder}>
              {[{ id: 'all', name: L.allFolders }, ...folders, { id: 'none', name: L.noFolder }].map((f) => (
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
            <section aria-label={L.matchingItems} className="mb-7 rounded-3xl bg-[var(--bg-secondary)] p-4 sm:p-5">
              <h2 className="mb-3 px-3 text-sm font-semibold text-[var(--text-secondary)]">
                {searchLoading ? L.searching : L.itemsMatching.replace('{q}', debouncedSearch.trim())}
              </h2>
              <ul className="grid gap-1 sm:grid-cols-2">
                {itemHits.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/collections/${item.collectionId}`}
                      className="flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-[var(--bg-tertiary)]"
                    >
                      {item.number != null && (
                        <span className="w-14 shrink-0 font-display text-sm font-bold tabular-nums text-[var(--text-secondary)]">{L.numAbbr} {item.number}</span>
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
              title={L.noMatch}
              actions={
                <button type="button" onClick={clearFilters} className={btn.ghost}>
                  {L.clearFilters}
                </button>
              }
            >
              {itemHits.length > 0 ? L.someItemsMatch : L.tryAnother}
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
              {L.showingN.replace('{n}', String(gridCollections.length)).replace('{total}', String(collections.length))}{' '}
              <button type="button" onClick={clearFilters} className="font-medium text-[var(--text-primary)] underline underline-offset-4">
                {L.showAll}
              </button>
            </p>
          )}
        </>
      )}

      <CreateCollectionDialog open={showCreateDialog} onOpenChange={setShowCreateDialog} onSuccess={fetchCollections} />
      <ImportCollectionDialog open={showImportDialog} onOpenChange={setShowImportDialog} onSuccess={fetchCollections} />
      {showSeriesImport && (
        <SeriesImportDialog
          onClose={() => setShowSeriesImport(false)}
          onDone={fetchCollections}
          onBackup={() => {
            setShowSeriesImport(false)
            setShowImportDialog(true)
          }}
        />
      )}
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
        <div role="menu" className="absolute right-0 top-12 z-50 w-72 max-w-[calc(100vw-2rem)] rounded-[20px] bg-[var(--bg-secondary)] p-2 shadow-2xl ring-1 ring-[var(--border-hover)]">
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
  const L = useI18n().messages.colList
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
        aria-label={L.actions}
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
  const L = useI18n().messages.colList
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
          {L.updateBadge}
        </span>
      )}
      {collection.sharedToCommunityId && (
        <span className={cn(pill, 'bg-[var(--bg-primary)] text-[var(--text-primary)]')}>
          <Users className="h-3 w-3" />
          {L.sharedBadge}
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
  const L = useI18n().messages.colList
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
            {L.complete}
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
          {c._count.items === 1 ? L.itemOne : L.itemsN.replace('{n}', c._count.items.toLocaleString())}
        </p>

        {tags.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-1.5">
            {tags.slice(0, 3).map((tag) => {
              const colors = getTagColor(tag)
              return (
                <button
                  key={tag}
                  type="button"
                  title={L.tagTitle.replace('{tag}', tag)}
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
              {L.ownedMissing.replace('{owned}', owned.toLocaleString()).replace('{missing}', (c._count.items - owned).toLocaleString())}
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
  const L = useI18n().messages.colList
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
          {update?.hasUpdate && <span className="ml-2 font-medium text-[var(--info-color)]">{L.updateAvailable}</span>}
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
  const L = useI18n().messages.colList
  const progress = progressOf(c)
  const missing = c._count.items - ownedOf(c)
  return (
    <section
      aria-label={L.pinnedLabel}
      onClick={onOpen}
      className="group mb-7 grid cursor-pointer overflow-hidden rounded-3xl bg-[var(--bg-secondary)] transition-colors hover:bg-[var(--bg-tertiary)] sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
    >
      <Cover collection={c} className="aspect-[16/9] w-full sm:aspect-auto sm:h-full sm:min-h-[220px]" sizes="(max-width: 640px) 100vw, 40vw" />
      <div className="flex flex-col p-6 sm:p-8">
        <span className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
          <Pin className="h-4 w-4" />
          {L.pinnedBadge}
        </span>
        <h2 className="font-display text-[30px] font-extrabold leading-[1.05] tracking-[-0.03em] text-[var(--text-primary)] sm:text-[36px]">{c.name}</h2>
        {c.description && <p className="mt-2 line-clamp-2 text-[var(--text-secondary)]">{c.description}</p>}
        <div className="mt-auto pt-6">
          <div className="mb-2.5 flex items-end gap-4">
            <span className="font-display text-[48px] font-extrabold leading-none tracking-[-0.04em] text-[var(--text-primary)] tabular-nums">{progress}%</span>
            <span className="pb-1 text-sm text-[var(--text-secondary)]">
              {missing === 0 ? L.allOwned : L.stillMissing.replace('{n}', missing.toLocaleString())}
            </span>
            <span className={cn(btn.ghost, 'ml-auto hidden sm:inline-flex')}>
              {L.open}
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
