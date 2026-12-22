'use client'

import { COMMUNITY_ENABLED } from '@/lib/features'
import { useI18n } from '@/lib/i18n/client'
import { useEffect, useState, useMemo, useCallback, useRef } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { Palette, Smile, Sparkles, Award, BarChart3, Trophy, Star, Users, Library, BookOpen, ChevronRight, ChevronDown, X, Heart, Folder, FolderPlus, Pin, Trash2, Edit, GripVertical } from 'lucide-react'
import LogoIcon from './LogoIcon'
import { cn } from '@/lib/utils'
import { Progress } from '@/components/ui/progress'
import { useAlert } from '@/hooks/useAlert'
import AlertDialog from './ui/alert-dialog'
import CreateCollectionDialog from './CreateCollectionDialog'
import { useMobileMenu } from '@/contexts/MobileMenuContext'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

interface Collection {
  id: string
  name: string
  folderId?: string | null
  ownedCount?: number
  isPinned?: boolean
  _count?: {
    items: number
  }
  items?: Array<{
    isOwned: boolean
  }>
}

interface Folder {
  id: string
  name: string
  _count?: {
    collections: number
  }
}

/**
 * Every page renders its own AppShell, so the sidebar mounts again on each navigation.
 * This module-level memory keeps what it knew between pages; localStorage keeps the
 * open and closed sections across reloads.
 */
const OPEN_KEY = 'sidebarCollectionsOpen'
const FOLDERS_KEY = 'sidebarOpenFolders'
const memory: {
  loaded: boolean
  collectionsOpen: boolean
  openFolders: string[]
  collections: Collection[] | null
  folders: Folder[] | null
} = { loaded: false, collectionsOpen: true, openFolders: [], collections: null, folders: null }

function loadMemory() {
  if (memory.loaded || typeof window === 'undefined') return
  memory.loaded = true
  try {
    memory.collectionsOpen = localStorage.getItem(OPEN_KEY) !== 'false'
    const folders = JSON.parse(localStorage.getItem(FOLDERS_KEY) || '[]')
    memory.openFolders = Array.isArray(folders) ? folders.filter((f): f is string => typeof f === 'string') : []
  } catch {
    /* private mode or bad JSON: keep the defaults */
  }
}

/** Order of one list as the sidebar shows it: saved order, else alphabetical, pinned collection first */
function orderedList(list: Collection[], orderKey: string): Collection[] {
  let out = [...list].sort((a, b) => a.name.localeCompare(b.name))
  const saved = typeof window !== 'undefined' ? localStorage.getItem(orderKey) : null
  if (saved) {
    try {
      const order = JSON.parse(saved) as string[]
      const byId = new Map(list.map((c) => [c.id, c]))
      const ordered = order.map((id) => byId.get(id)).filter((c): c is Collection => Boolean(c))
      const rest = out.filter((c) => !order.includes(c.id))
      out = [...ordered, ...rest]
    } catch {
      /* fall back to alphabetical */
    }
  }
  const at = out.findIndex((c) => c.isPinned)
  if (at > 0) out.unshift(...out.splice(at, 1))
  return out
}

/**
 * One collection row. Declared outside Sidebar: a component created inside another one is a new
 * type on every render, so React would remount the rows and cut off a drag in progress.
 */
function SortableCollectionItem({
  collection,
  active,
  onOpen,
  dragLabel,
  pinnedLabel,
}: {
  collection: Collection
  active: boolean
  onOpen: (id: string) => void
  dragLabel: string
  pinnedLabel: string
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: collection.id })
  const itemTotal = collection._count?.items ?? 0
  const pct = itemTotal > 0 && collection.ownedCount !== undefined ? Math.round((collection.ownedCount / itemTotal) * 100) : null

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1, position: 'relative', zIndex: isDragging ? 10 : undefined }}
      className={cn(
        'group flex w-full items-center gap-1 rounded-lg px-2 py-2 text-left text-sm smooth-transition',
        active ? 'bg-[var(--bg-secondary)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-primary)] hover:text-[var(--text-primary)]'
      )}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`${dragLabel}: ${collection.name}`}
        title={dragLabel}
        className="-ml-1 cursor-grab touch-none rounded p-1 text-[var(--text-muted)] smooth-transition hover:text-[var(--text-primary)] focus-visible:opacity-100 active:cursor-grabbing lg:opacity-0 lg:group-hover:opacity-100"
      >
        <GripVertical className="h-3 w-3" />
      </button>
      <button type="button" onClick={() => onOpen(collection.id)} className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left">
        <span className="flex min-w-0 items-center gap-1.5">
          {collection.isPinned && <Pin className="h-3 w-3 shrink-0 text-[var(--accent-text)]" aria-label={pinnedLabel} />}
          <span className="truncate">{collection.name}</span>
        </span>
        {pct !== null && (
          <span className={cn('shrink-0 text-xs tabular-nums', active ? 'font-semibold text-[var(--accent-text)]' : 'text-[var(--text-muted)]')}>{pct}%</span>
        )}
      </button>
    </div>
  )
}

export default function Sidebar() {
  const Tm = useI18n().messages.misc
  const Tf = useI18n().messages.landing.footer
  const Tt = useI18n().messages.tabs
  const { t } = useI18n()
  const router = useRouter()
  const pathname = usePathname()
  const { data: session } = useSession()
  const { isSidebarOpen, setIsSidebarOpen } = useMobileMenu()
  // After the first page, the sidebar starts with what it showed before instead of an empty list
  const [collections, setCollectionsState] = useState<Collection[]>(() => (memory.loaded && memory.collections) || [])
  const [folders, setFoldersState] = useState<Folder[]>(() => (memory.loaded && memory.folders) || [])
  const [openFolders, setOpenFolders] = useState<Set<string>>(() => new Set(memory.loaded ? memory.openFolders : []))
  const [editingFolder, setEditingFolder] = useState<string | null>(null)
  const [newFolderName, setNewFolderName] = useState('')
  const [showNewFolderInput, setShowNewFolderInput] = useState(false)
  const [isCollectionsOpen, setIsCollectionsOpen] = useState(() => (memory.loaded ? memory.collectionsOpen : true))
  const setCollections = useCallback((next: Collection[] | ((prev: Collection[]) => Collection[])) => {
    setCollectionsState((prev) => {
      const value = typeof next === 'function' ? next(prev) : next
      memory.collections = value
      return value
    })
  }, [])
  const setFolders = useCallback((next: Folder[] | ((prev: Folder[]) => Folder[])) => {
    setFoldersState((prev) => {
      const value = typeof next === 'function' ? next(prev) : next
      memory.folders = value
      return value
    })
  }, [])

  // First page load: read the saved open/closed state after hydration, so server and client agree
  // Saving starts only once the saved state is applied, or the defaults would overwrite it
  const [hydrated, setHydrated] = useState(() => memory.loaded)
  useEffect(() => {
    if (memory.loaded) return
    loadMemory()
    setIsCollectionsOpen(memory.collectionsOpen)
    setOpenFolders(new Set(memory.openFolders))
    setHydrated(true)
  }, [])

  // Remember open and closed sections
  useEffect(() => {
    if (!hydrated) return
    memory.collectionsOpen = isCollectionsOpen
    try {
      localStorage.setItem(OPEN_KEY, String(isCollectionsOpen))
    } catch {}
  }, [isCollectionsOpen, hydrated])
  useEffect(() => {
    if (!hydrated) return
    memory.openFolders = Array.from(openFolders)
    try {
      localStorage.setItem(FOLDERS_KEY, JSON.stringify(memory.openFolders))
    } catch {}
  }, [openFolders, hydrated])
  const touchStartX = useRef<number | null>(null)
  const touchStartY = useRef<number | null>(null)
  const prefetchedRoutes = useRef<Set<string>>(new Set())
  
  // Close sidebar when route changes on mobile
  useEffect(() => {
    setIsSidebarOpen(false)
  }, [pathname, setIsSidebarOpen])
  const [showProgress, setShowProgress] = useState(() => {
    // Initialize from localStorage immediately to prevent flicker
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('showProgressInSidebar')
      return saved !== 'false'
    }
    return true
  })
  const [isMounted, setIsMounted] = useState(false)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [enableGoldenAccents, setEnableGoldenAccents] = useState(true)
  const { alertDialog, showAlert, closeAlert } = useAlert()

  useEffect(() => {
    setIsMounted(true)
  }, [])

  const fetchCollections = useCallback(async () => {
    try {
      // Add cache-busting to ensure fresh data
      const res = await fetch(`/api/collections?t=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
        },
      })
      if (res.ok) {
        const data = await res.json()
        setCollections(data)
      }
    } catch (error) {
      console.error('Error fetching collections:', error)
    }
  }, [])

  const fetchFolders = useCallback(async () => {
    try {
      const res = await fetch('/api/folders')
      if (res.ok) {
        const data = await res.json()
        setFolders(data)
      }
    } catch (error) {
      console.error('Error fetching folders:', error)
    }
  }, [])

  useEffect(() => {
    if (session?.user?.id) {
      fetchCollections()
      fetchFolders()
    }
  }, [session, fetchCollections, fetchFolders])
  
  // Listen for collection updates (when collections are added from recommended/community)
  useEffect(() => {
    const handleCollectionsUpdated = () => {
      console.log('[Sidebar] Received collectionsUpdated event, refreshing...')
      // Small delay to ensure server-side changes are committed
      setTimeout(() => {
        fetchCollections()
      }, 100)
    }
    
    window.addEventListener('collectionsUpdated', handleCollectionsUpdated)
    
    return () => {
      window.removeEventListener('collectionsUpdated', handleCollectionsUpdated)
    }
  }, [fetchCollections])
  
  // Fetch user settings for golden accents (guests have none)
  const signedInId = session?.user?.id
  useEffect(() => {
    if (!signedInId) return
    const fetchSettings = () => {
      fetch('/api/user/profile')
        .then(res => res.json())
        .then(data => {
          setEnableGoldenAccents(data.enableGoldenAccents !== false)
        })
        .catch(err => console.error('Error fetching user settings:', err))
    }
    
    // Fetch on mount
    fetchSettings()
    
    // Listen for settings updates
    const handleSettingsUpdate = (event: CustomEvent) => {
      if (event.detail?.enableGoldenAccents !== undefined) {
        setEnableGoldenAccents(event.detail.enableGoldenAccents)
      } else {
        // If other settings changed, refetch to get latest
        fetchSettings()
      }
    }
    
    // Also refetch when window gains focus (user might have changed settings in another tab)
    const handleFocus = () => {
      fetchSettings()
    }
    
    window.addEventListener('settings-updated', handleSettingsUpdate as EventListener)
    window.addEventListener('focus', handleFocus)
    
    return () => {
      window.removeEventListener('settings-updated', handleSettingsUpdate as EventListener)
      window.removeEventListener('focus', handleFocus)
    }
  }, [signedInId])
  
  // Refetch settings when component becomes visible (handles navigation back to page)
  useEffect(() => {
    if (!isMounted || !signedInId) return
    
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetch('/api/user/profile')
          .then(res => res.json())
          .then(data => {
            setEnableGoldenAccents(data.enableGoldenAccents !== false)
          })
          .catch(err => console.error('Error fetching user settings:', err))
      }
    }
    
    document.addEventListener('visibilitychange', handleVisibilityChange)
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [isMounted, signedInId])
  
  useEffect(() => {
    if (!isMounted) return
    
    // Listen for storage changes to update progress visibility
    const handleStorageChange = () => {
      const savedShowProgress = localStorage.getItem('showProgressInSidebar')
      setShowProgress(savedShowProgress !== 'false')
    }
    window.addEventListener('storage', handleStorageChange)
    // Check less frequently (2 seconds instead of 500ms)
    const interval = setInterval(() => {
      const savedShowProgress = localStorage.getItem('showProgressInSidebar')
      setShowProgress(savedShowProgress !== 'false')
    }, 2000)
    return () => {
      window.removeEventListener('storage', handleStorageChange)
      clearInterval(interval)
    }
  }, [isMounted])

  // Calculate overall progress across all collections (memoized)
  const { totalItems, ownedItems, percentage } = useMemo(() => {
    let total = 0
    let owned = 0

    collections.forEach(collection => {
      // Use ownedCount if available (from optimized API), otherwise calculate from items
      if ((collection as any).ownedCount !== undefined) {
        total += collection._count?.items || 0
        owned += (collection as any).ownedCount || 0
      } else if (collection.items && collection.items.length > 0) {
        total += collection.items.length
        owned += collection.items.filter(item => item.isOwned).length
      } else if (collection._count?.items) {
        // Fallback if items array is not available and no ownedCount
        total += collection._count.items
        // Can't calculate owned without items array or ownedCount
      }
    })

    const percentage = total > 0 ? Math.round((owned / total) * 100) : 0
    return { totalItems: total, ownedItems: owned, percentage }
  }, [collections])

  const isActive = useCallback((path: string) => {
    if (path === '/recommended') {
      return pathname === '/recommended'
    }
    if (path === '/community') {
      return pathname === '/community'
    }
    if (path === '/') {
      return pathname === '/'
    }
    return pathname.startsWith(path)
  }, [pathname])

  const isCollectionActive = useCallback((collectionId: string) => {
    return pathname === `/collections/${collectionId}`
  }, [pathname])

  const toggleFolder = useCallback((folderId: string) => {
    setOpenFolders(prev => {
      const newSet = new Set(prev)
      if (newSet.has(folderId)) {
        newSet.delete(folderId)
      } else {
        newSet.add(folderId)
      }
      return newSet
    })
  }, [])

  const handleCreateFolder = useCallback(async () => {
    if (!newFolderName.trim()) {
      setShowNewFolderInput(false)
      return
    }

    try {
      const res = await fetch('/api/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newFolderName.trim() }),
      })

      if (res.ok) {
        const folder = await res.json()
        setFolders(prev => [...prev, folder])
        setNewFolderName('')
        setShowNewFolderInput(false)
        setOpenFolders(prev => new Set([...Array.from(prev), folder.id]))
      }
    } catch (error) {
      console.error('Error creating folder:', error)
    }
  }, [newFolderName])

  const handleDeleteFolder = useCallback(async (folderId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirm('Are you sure you want to delete this folder? Collections in it will be moved to "All Collections".')) {
      return
    }

    try {
      const res = await fetch(`/api/folders/${folderId}`, {
        method: 'DELETE',
      })

      if (res.ok) {
        setFolders(prev => prev.filter(f => f.id !== folderId))
        setOpenFolders(prev => {
          const newSet = new Set(prev)
          newSet.delete(folderId)
          return newSet
        })
        fetchCollections() // Refresh collections to update folderId
      }
    } catch (error) {
      console.error('Error deleting folder:', error)
    }
  }, [fetchCollections])

  const handleEditFolder = useCallback(async (folderId: string, newName: string) => {
    if (!newName.trim()) {
      setEditingFolder(null)
      return
    }

    try {
      const res = await fetch(`/api/folders/${folderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName.trim() }),
      })

      if (res.ok) {
        const updatedFolder = await res.json()
        setFolders(prev => prev.map(f => f.id === folderId ? updatedFolder : f))
        setEditingFolder(null)
      }
    } catch (error) {
      console.error('Error updating folder:', error)
    }
  }, [])

  const [orderVersion, setOrderVersion] = useState(0)
  const openCollection = useCallback(
    (id: string) => {
      router.push(`/collections/${id}`)
      setIsSidebarOpen(false)
    },
    [router, setIsSidebarOpen]
  )
  const sensors = useSensors(
    // A few pixels of movement before a drag starts, so a tap on the handle is not a drag
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  // Group collections by folder
  const collectionsByFolder = useMemo(() => {
    const grouped: Record<string, Collection[]> = {}
    const noFolder: Collection[] = []

    collections.forEach(collection => {
      if (collection.folderId) {
        if (!grouped[collection.folderId]) {
          grouped[collection.folderId] = []
        }
        grouped[collection.folderId].push(collection)
      } else {
        noFolder.push(collection)
      }
    })

    for (const folderId in grouped) grouped[folderId] = orderedList(grouped[folderId], `collectionOrder_${folderId}`)
    const sortedNoFolder = orderedList(noFolder, 'collectionOrder_noFolder')
    noFolder.splice(0, noFolder.length, ...sortedNoFolder)

    return { grouped, noFolder }
  }, [collections, orderVersion])

  // Reorder within the list as it is shown (saved order, pinned first), not the order the API returned
  const handleCollectionDragEnd = useCallback((event: DragEndEvent, folderId: string | null) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const shown = folderId ? collectionsByFolder.grouped[folderId] || [] : collectionsByFolder.noFolder
    const oldIndex = shown.findIndex((c) => c.id === active.id)
    const newIndex = shown.findIndex((c) => c.id === over.id)
    if (oldIndex === -1 || newIndex === -1) return
    const orderKey = folderId ? `collectionOrder_${folderId}` : 'collectionOrder_noFolder'
    try {
      localStorage.setItem(orderKey, JSON.stringify(arrayMove(shown, oldIndex, newIndex).map((c) => c.id)))
    } catch {}
    setOrderVersion((v) => v + 1)
    window.dispatchEvent(new Event('collectionOrderChanged'))
  }, [collectionsByFolder])

  return (
    <>
      {/* Mobile overlay with swipe to close */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
          onTouchStart={(e) => {
            const touch = e.touches[0]
            touchStartX.current = touch.clientX
            touchStartY.current = touch.clientY
          }}
          onTouchMove={(e) => {
            if (touchStartX.current !== null && touchStartY.current !== null) {
              const touch = e.touches[0]
              const deltaX = touch.clientX - touchStartX.current
              const deltaY = touch.clientY - touchStartY.current
              
              // If swiping left more than right, and more horizontal than vertical
              if (deltaX < -10 && Math.abs(deltaX) > Math.abs(deltaY)) {
                e.preventDefault()
              }
            }
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current !== null) {
              const touch = e.changedTouches[0]
              const deltaX = touch.clientX - touchStartX.current
              
              // If swiped left more than 50px, close sidebar
              if (deltaX < -50) {
                setIsSidebarOpen(false)
              }
            }
            touchStartX.current = null
            touchStartY.current = null
          }}
        />
      )}

      {/* Sidebar with swipe to close */}
      <aside
        className={cn(
          "fixed left-0 top-0 h-full w-64 bg-[var(--bg-sidebar)] border-r border-[var(--border-color)] z-50 transition-transform duration-300 ease-in-out will-change-transform",
          "lg:translate-x-0",
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
        style={{ 
          opacity: isMounted ? 1 : 0,
          transition: 'opacity 0.2s ease-in, transform 0.3s ease-in-out'
        }}
        onTouchStart={(e) => {
          const touch = e.touches[0]
          touchStartX.current = touch.clientX
          touchStartY.current = touch.clientY
        }}
        onTouchMove={(e) => {
          if (isSidebarOpen && touchStartX.current !== null) {
            const touch = e.touches[0]
            const deltaX = touch.clientX - touchStartX.current
            
            // If swiping left (closing), allow it
            if (deltaX < -10) {
              e.preventDefault()
            }
          }
        }}
        onTouchEnd={(e) => {
          if (isSidebarOpen && touchStartX.current !== null) {
            const touch = e.changedTouches[0]
            const deltaX = touch.clientX - touchStartX.current
            
            // If swiped left more than 50px, close sidebar
            if (deltaX < -50) {
              setIsSidebarOpen(false)
            }
          }
          touchStartX.current = null
          touchStartY.current = null
        }}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between px-5 h-[73px]">
            <Link href="/" className="flex items-center gap-2.5 hover:opacity-80 smooth-transition">
              <LogoIcon width={26} height={26} className="h-[26px] w-[26px]" />
              <span className="font-display text-[22px] font-extrabold leading-none tracking-[-0.02em] text-[var(--text-primary)]">
                Colletro
              </span>
              <span className="rounded-full border border-[var(--border-hover)] px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Beta
              </span>
            </Link>
            <button
              onClick={() => setIsSidebarOpen(false)}
              className="lg:hidden text-[var(--text-secondary)] hover:text-[var(--text-primary)] smooth-transition"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto px-3 pb-4 pt-2 space-y-0.5" aria-label={Tm.mainNav}>
            {/* Your Collections */}
            <div>
              <div className="px-3 pb-2 text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">{t('nav.library')}</div>
              <div className="flex items-center gap-2">
                <button
                  onMouseEnter={() => {
                    // Prefetch route and data on hover
                    if (!prefetchedRoutes.current.has('/')) {
                      prefetchedRoutes.current.add('/')
                      // Prefetch the route
                      router.prefetch('/')
                      // Prefetch the API data
                      fetch('/api/collections', { 
                        method: 'GET',
                        cache: 'no-store',
                        headers: { 'Cache-Control': 'no-cache' }
                      }).catch(() => {})
                      console.log('[Prefetch] Prefetching / (Your Collections)')
                    }
                  }}
                  onClick={() => {
                    setIsCollectionsOpen(!isCollectionsOpen)
                    if (!isCollectionsOpen) {
                      router.push('/')
                      setIsSidebarOpen(false)
                    }
                  }}
                  className={cn(
                    "flex-1 flex items-center justify-between px-3 py-2.5 rounded-lg text-left smooth-transition",
                    isActive('/') && !isCollectionsOpen
                      ? "bg-[var(--bg-secondary)] text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <Library className="h-[18px] w-[18px]" strokeWidth={2} />
                    <span className="font-medium">{t('nav.yourCollections')}</span>
                  </div>
                  {isCollectionsOpen ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4" />
                  )}
                </button>
              </div>

              {/* Collections List */}
              {isCollectionsOpen && (
                <div className="mt-1 space-y-0.5">
                  <button
                    onMouseEnter={() => {
                      // Prefetch route and data on hover
                      if (!prefetchedRoutes.current.has('/')) {
                        prefetchedRoutes.current.add('/')
                        // Prefetch the route
                        router.prefetch('/')
                        // Prefetch the API data
                        fetch('/api/collections', { 
                          method: 'GET',
                          cache: 'force-cache',
                          headers: { 'Cache-Control': 'public, max-age=60' }
                        }).catch(() => {})
                        console.log('[Prefetch] Prefetching /')
                      }
                    }}
                    onClick={() => {
                      router.push('/')
                      setIsSidebarOpen(false)
                    }}
                    className={cn(
                      "w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left smooth-transition text-sm",
                      pathname === '/'
                        ? "bg-[var(--bg-secondary)] text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]"
                    )}
                  >
                    <span>{t('nav.allCollections')}</span>
                  </button>

                  {/* Create Folder Input - Only shown when active */}
                  {showNewFolderInput && (
                    <div className="flex items-center gap-2 px-3 py-2">
                      <input
                        type="text"
                        value={newFolderName}
                        onChange={(e) => setNewFolderName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            handleCreateFolder()
                          } else if (e.key === 'Escape') {
                            setNewFolderName('')
                            setShowNewFolderInput(false)
                          }
                        }}
                        onBlur={() => {
                          if (!newFolderName.trim()) {
                            setShowNewFolderInput(false)
                          }
                        }}
                        placeholder={Tm.folderName}
                        autoFocus
                        className="flex-1 px-2 py-1 text-xs bg-[var(--bg-tertiary)] border border-[var(--border-hover)] rounded text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-color)]"
                      />
                      <button
                        onClick={handleCreateFolder}
                        className="p-1 text-[var(--accent-text)] hover:text-[var(--accent-text)]/80 smooth-transition"
                        title={Tm.createFolder}
                      >
                        <FolderPlus className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => {
                          setNewFolderName('')
                          setShowNewFolderInput(false)
                        }}
                        className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] smooth-transition"
                        title={Tm.cancel}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  )}

                  {/* Folders */}
                  {folders.map((folder) => {
                    const isOpen = openFolders.has(folder.id)
                    const folderCollections = collectionsByFolder.grouped[folder.id] || []

                    return (
                      <div key={folder.id} className="space-y-1">
                        <div className="flex items-center group">
                          <button
                            onClick={() => toggleFolder(folder.id)}
                            className={cn(
                              "flex-1 flex items-center gap-2 px-3 py-2 rounded-lg text-left smooth-transition text-sm relative",
                              "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]"
                            )}
                          >
                            {isOpen ? (
                              <ChevronDown className="h-3 w-3 flex-shrink-0" />
                            ) : (
                              <ChevronRight className="h-3 w-3 flex-shrink-0" />
                            )}
                            <Folder className="h-3 w-3 flex-shrink-0 absolute left-8" />
                            <div className="flex items-center gap-1 flex-1 ml-5 min-w-0">
                              {editingFolder === folder.id ? (
                                <input
                                  type="text"
                                  defaultValue={folder.name}
                                  onBlur={(e) => handleEditFolder(folder.id, e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      handleEditFolder(folder.id, e.currentTarget.value)
                                    } else if (e.key === 'Escape') {
                                      setEditingFolder(null)
                                    }
                                  }}
                                  autoFocus
                                  className="flex-1 px-1 text-xs bg-[var(--bg-secondary)] border border-[var(--accent-color)] rounded text-[var(--text-primary)] focus:outline-none"
                                  onClick={(e) => e.stopPropagation()}
                                />
                              ) : (
                                <span className="truncate flex-1">{folder.name}</span>
                              )}
                              {folder._count && (
                                <span className="text-xs text-[var(--text-muted)] flex-shrink-0">({folder._count.collections})</span>
                              )}
                            </div>
                          </button>
                          <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 smooth-transition">
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                setEditingFolder(folder.id)
                              }}
                              className="p-1 text-[var(--text-muted)] hover:text-[var(--accent-text)] smooth-transition"
                              title={Tm.renameFolder}
                            >
                              <Edit className="h-3 w-3" />
                            </button>
                            <button
                              onClick={(e) => handleDeleteFolder(folder.id, e)}
                              className="p-1 text-[var(--text-muted)] hover:text-[var(--danger-color)] smooth-transition"
                              title={Tm.deleteFolder}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        {isOpen && folderCollections.length > 0 && (
                          <div className="ml-6 space-y-1 border-l border-[var(--border-color)] pl-3">
                            <DndContext
                              sensors={sensors}
                              collisionDetection={closestCenter}
                              onDragEnd={(e) => handleCollectionDragEnd(e, folder.id)}
                            >
                              <SortableContext
                                items={folderCollections.map(c => c.id)}
                                strategy={verticalListSortingStrategy}
                              >
                                {folderCollections.map((collection) => (
                                  <SortableCollectionItem
                                    key={collection.id}
                                    collection={collection}
                                    active={isCollectionActive(collection.id)}
                                    onOpen={openCollection}
                                    dragLabel={Tm.dragToReorder}
                                    pinnedLabel={Tm.pinned}
                                  />
                                ))}
                              </SortableContext>
                            </DndContext>
                          </div>
                        )}
                      </div>
                    )
                  })}

                  {/* Collections without folder */}
                  {collectionsByFolder.noFolder.length > 0 && (
                    <div className="mt-2 space-y-1">
                      <DndContext
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragEnd={(e) => handleCollectionDragEnd(e, null)}
                      >
                        <SortableContext
                          items={collectionsByFolder.noFolder.map(c => c.id)}
                          strategy={verticalListSortingStrategy}
                        >
                          {collectionsByFolder.noFolder.map((collection) => (
                            <SortableCollectionItem
                              key={collection.id}
                              collection={collection}
                              active={isCollectionActive(collection.id)}
                              onOpen={openCollection}
                              dragLabel={Tm.dragToReorder}
                              pinnedLabel={Tm.pinned}
                            />
                          ))}
                        </SortableContext>
                      </DndContext>
                    </div>
                  )}
                </div>
              )}
            {/* Wishlist */}
            <button
              onMouseEnter={() => {
                // Prefetch route and data on hover
                if (!prefetchedRoutes.current.has('/wishlist')) {
                  prefetchedRoutes.current.add('/wishlist')
                  // Prefetch the route
                  router.prefetch('/wishlist')
                  // Prefetch the API data
                  fetch('/api/wishlist', { 
                    method: 'GET',
                    cache: 'no-store',
                    headers: { 'Cache-Control': 'no-cache' }
                  }).catch(() => {})
                  console.log('[Prefetch] Prefetching /wishlist')
                }
              }}
              onClick={() => {
                router.push('/wishlist')
                setIsSidebarOpen(false)
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left smooth-transition",
                isActive('/wishlist')
                  ? "bg-[var(--bg-secondary)] text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]"
              )}
            >
              <Heart className="h-[18px] w-[18px]" strokeWidth={2} />
              <span className="font-medium">{t('nav.wishlist')}</span>
            </button>
            </div>
            {/* Explore */}
            <div className="pt-5">
              <div className="px-3 pb-2 text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">{t('nav.explore')}</div>
            {/* Series from Inducks */}
            <button
              onMouseEnter={() => router.prefetch('/series')}
              onClick={() => {
                router.push('/series')
                setIsSidebarOpen(false)
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left smooth-transition",
                pathname?.startsWith('/series')
                  ? "bg-[var(--bg-secondary)] text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]"
              )}
            >
              <BookOpen className="h-[18px] w-[18px]" strokeWidth={2} />
              <span className="font-medium">{t('series.nav')}</span>
            </button>

            <button
              onMouseEnter={() => router.prefetch('/people')}
              onClick={() => {
                router.push('/people')
                setIsSidebarOpen(false)
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left smooth-transition",
                pathname?.startsWith('/people')
                  ? "bg-[var(--bg-secondary)] text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]"
              )}
            >
              <Palette className="h-[18px] w-[18px]" strokeWidth={2} />
              <span className="font-medium">{t('stories.peopleNav')}</span>
            </button>

            <button
              onMouseEnter={() => router.prefetch('/characters')}
              onClick={() => {
                router.push('/characters')
                setIsSidebarOpen(false)
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left smooth-transition",
                pathname?.startsWith('/characters')
                  ? "bg-[var(--bg-secondary)] text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]"
              )}
            >
              <Smile className="h-[18px] w-[18px]" strokeWidth={2} />
              <span className="font-medium">{t('stories.charactersNav')}</span>
            </button>

            {COMMUNITY_ENABLED && (
              <>
            {/* Community Collections */}
            <button
              onMouseEnter={() => {
                // Prefetch route and data on hover
                if (!prefetchedRoutes.current.has('/community')) {
                  prefetchedRoutes.current.add('/community')
                  // Prefetch the route
                  router.prefetch('/community')
                  // Prefetch the API data
                  fetch('/api/community-collections', { 
                    method: 'GET',
                    cache: 'no-store',
                    headers: { 'Cache-Control': 'no-cache' }
                  }).catch(() => {})
                  console.log('[Prefetch] Prefetching /community')
                }
              }}
              onClick={() => {
                router.push('/community')
                setIsSidebarOpen(false)
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left smooth-transition",
                isActive('/community')
                  ? "bg-[var(--bg-secondary)] text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]"
              )}
            >
              <Users className="h-[18px] w-[18px]" strokeWidth={2} />
              <span className="font-medium">{t('nav.community')}</span>
            </button>
              </>
            )}

            {/* Neuheiten last: a list to check now and then, not a place to browse */}
            <button
              onMouseEnter={() => router.prefetch('/releases')}
              onClick={() => {
                router.push('/releases')
                setIsSidebarOpen(false)
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left smooth-transition",
                pathname?.startsWith('/releases')
                  ? "bg-[var(--bg-secondary)] text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]"
              )}
            >
              <Sparkles className="h-[18px] w-[18px]" strokeWidth={2} />
              <span className="font-medium">{t('releases.nav')}</span>
            </button>

            </div>

            {/* Your progress, moved here from the top bar */}
            {session?.user?.id && (
              <div className="pt-5">
                <div className="px-3 pb-2 text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">{t('nav.you')}</div>
                {[
                  { href: '/statistics', label: t('nav.statistics'), icon: BarChart3 },
                  { href: '/achievements', label: t('nav.achievements'), icon: Award },
                  { href: '/leaderboard', label: t('nav.leaderboard'), icon: Trophy },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsSidebarOpen(false)}
                    className={cn(
                      "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left smooth-transition",
                      isActive(item.href)
                        ? "bg-[var(--bg-secondary)] text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]"
                    )}
                  >
                    <item.icon className="h-[18px] w-[18px]" strokeWidth={2} />
                    <span className="font-medium">{item.label}</span>
                  </Link>
                ))}
              </div>
            )}
          </nav>

          {/* Overall Progress */}
          {session?.user?.id && collections.length > 0 && showProgress && (
            <div className="px-4 py-3 border-t border-[var(--border-color)]">
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">{Tm.allCollections}</span>
                  <span className="font-display text-xl font-extrabold leading-none text-[var(--accent-text)]">{percentage}%</span>
                </div>
                <Progress 
                  value={percentage} 
                  className="h-1.5"
                  enableGradient={enableGoldenAccents}
                />
                <div className="text-xs tabular-nums text-[var(--text-muted)]">
                  {Tt.ownedOf.replace('{n}', String(ownedItems)).replace('{total}', String(totalItems))}
                </div>
              </div>
            </div>
          )}

          {/* About, help and the legal pages, reachable from every page */}
          <div className="flex flex-wrap gap-x-3 gap-y-1 border-t border-[var(--border-color)] px-5 py-3 text-xs text-[var(--text-muted)]">
            {[
              { href: '/about', label: Tf.about },
              { href: '/blog', label: t('blog.name') },
              { href: '/help', label: Tf.help },
              { href: '/impressum', label: Tf.imprint },
              { href: '/privacy', label: Tf.privacy },
              { href: '/terms', label: Tf.terms },
              { href: '/cookies', label: Tf.cookies },
            ].map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setIsSidebarOpen(false)} className="hover:text-[var(--text-primary)]">
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      </aside>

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

      <CreateCollectionDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onSuccess={() => {
          fetchCollections()
          setShowCreateDialog(false)
        }}
      />

    </>
  )
}
