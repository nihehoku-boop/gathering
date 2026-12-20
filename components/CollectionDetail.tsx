'use client'

import { useEffect, useState, useRef, startTransition } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { CollectionCache } from '@/lib/collection-cache'
import { useI18n } from '@/lib/i18n/client'
import { useToast } from '@/components/Toaster'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Input } from '@/components/ui/input'
import { Plus, Check, X, Upload, Grid3x3, List, Edit, ChevronDown, Image as ImageIcon, Download, Share2, Trash2, Heart, CheckSquare2, Copy, Link as LinkIcon, ArrowUpDown, MoreHorizontal, Package, ChevronLeft, ChevronRight, Search, RefreshCw, Layers, Pin, PinOff, ArrowLeft } from 'lucide-react'
import { variantCover } from '@/lib/variant-covers'
import ItemStories from '@/components/series/ItemStories'
import ActionMenu from './ActionMenu'
import CollectionSyncDialog from './CollectionSyncDialog'
import Navbar from './Navbar'
import Sidebar from './Sidebar'
import BulkImportDialog from './BulkImportDialog'
import AddItemDialog from './AddItemDialog'
import EditItemDialog from './EditItemDialog'
import EditCollectionDialog from './EditCollectionDialog'
import AlternativeCoversView from './AlternativeCoversView'
import MissingImagesDialog from './MissingImagesDialog'
import AlertDialog from './ui/alert-dialog'
import { useAlert } from '@/hooks/useAlert'
import ItemCardSkeleton from './ItemCardSkeleton'
import { getTemplateFields, type TemplateField } from '@/lib/item-templates'

interface Item {
  id: string
  name: string
  number: number | null
  isOwned: boolean
  notes: string | null
  image: string | null
  alternativeImages?: string
  wear: string | null
  personalRating: number | null
  logDate: string | null
  customFields?: string | Record<string, any>
  isInWishlist?: boolean
}

interface Collection {
  id: string
  name: string
  description: string | null
  category: string | null
  template?: string | null
  customFieldDefinitions?: string | null
  coverImage?: string | null
  coverImageAspectRatio?: string | null
  tags?: string
  autoWishlist?: boolean
  isPinned?: boolean
  items: Item[]
}

// Helper function to get custom field definitions
const getCustomFieldDefinitions = (collection: Collection | null): any[] => {
  if (!collection?.customFieldDefinitions) return []
  try {
    const parsed = typeof collection.customFieldDefinitions === 'string'
      ? JSON.parse(collection.customFieldDefinitions)
      : collection.customFieldDefinitions
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

// Helper function to get template fields (either from predefined template or custom definitions)
const getTemplateFieldsForCollection = (collection: Collection | null): TemplateField[] => {
  if (!collection) return []
  
  // If it's a custom template, use customFieldDefinitions
  if (collection.template === 'custom' && collection.customFieldDefinitions) {
    return getCustomFieldDefinitions(collection) as TemplateField[]
  }
  
  // Otherwise, use predefined template fields
  return getTemplateFields(collection.template)
}

// Fixed page size: every page must have the same size or offsets drift and
// items get skipped. 60 divides evenly into 2 to 6 columns.
const ITEMS_PAGE_SIZE = 60

// Turns a list key (sort|status|search) into the items API query string
const itemsQuery = (key: string): string => {
  const [sort, status = 'all', q = ''] = key.split('|')
  let query = `sortBy=${encodeURIComponent(sort)}`
  if (status !== 'all') query += `&status=${status}`
  if (q.trim()) query += `&q=${encodeURIComponent(q.trim())}`
  return query
}

// Helper function to get custom fields from item
/** The cover to show: the variant the user owns when we have its picture, else the item's own */
const shownCover = (item: Item): string | null => variantCover(getItemCustomFields(item).coverVariant) ?? item.image

const getItemCustomFields = (item: Item): Record<string, any> => {
  if (!item.customFields) return {}
  try {
    return typeof item.customFields === 'string'
      ? JSON.parse(item.customFields)
      : item.customFields
  } catch {
    return {}
  }
}

export default function CollectionDetail({ collectionId }: { collectionId: string }) {
  const [enableGoldenAccents, setEnableGoldenAccents] = useState(true)
  const [autoRemoveFromWishlist, setAutoRemoveFromWishlist] = useState(true)
  const router = useRouter()
  const toast = useToast()
  const { t } = useI18n()
  const [collection, setCollection] = useState<Collection | null>(null)
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [itemsPage, setItemsPage] = useState(1)
  const [hasMoreItems, setHasMoreItems] = useState(true)
  const [totalItemsCount, setTotalItemsCount] = useState(0)
  const [totalOwnedCount, setTotalOwnedCount] = useState(0)
  // Use refs to track latest values for observer callback
  const [showAddItemDialog, setShowAddItemDialog] = useState(false)
  const [showBulkImport, setShowBulkImport] = useState(false)
  const [viewMode, setViewMode] = useState<'cover' | 'list'>('cover')
  const [sortBy, setSortBy] = useState<'number-asc' | 'number-desc' | 'name-asc' | 'name-desc' | 'owned' | 'not-owned' | 'rating-high' | 'rating-low' | 'date-new' | 'date-old'>('number-asc')
  const [statusFilter, setStatusFilter] = useState<'all' | 'owned' | 'missing'>('all')
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  // Quick search in the top bar links here with ?search=
  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get('search')
    if (initial) {
      setSearchInput(initial)
      setSearchQuery(initial)
    }
  }, [])
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null)
  // One key for sort + filter + search: drives fetching, caching and prefetching
  const listKey = `${sortBy}|${statusFilter}|${searchQuery.replace(/\|/g, ' ')}`
  const [showSortMenu, setShowSortMenu] = useState(false)
  const [editingItem, setEditingItem] = useState<Item | null>(null)
  const [showEditCollection, setShowEditCollection] = useState(false)
  const [viewingAlternatives, setViewingAlternatives] = useState<Item | null>(null)
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set())
  const [isSelectionMode, setIsSelectionMode] = useState(false)
  const [isPublic, setIsPublic] = useState(false)
  const [shareToken, setShareToken] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [showShareMenu, setShowShareMenu] = useState(false)
  const [updateStatus, setUpdateStatus] = useState<{ hasUpdate: boolean; isCustomized: boolean } | null>(null)
  const [showSyncDialog, setShowSyncDialog] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [showMissingImagesDialog, setShowMissingImagesDialog] = useState(false)
  const { alertDialog, showAlert, showConfirm, closeAlert } = useAlert()

  useEffect(() => {
    const fetchSettings = () => {
      fetch('/api/user/profile')
        .then(res => res.json())
        .then(data => {
          setEnableGoldenAccents(data.enableGoldenAccents !== false)
          setAutoRemoveFromWishlist(data.autoRemoveFromWishlist !== false)
        })
        .catch(err => console.error('Error fetching user settings:', err))
    }
    
    fetchCollection()
    // Fetch user settings for golden accents
    fetchSettings()
    
    // Listen for settings updates
    const handleSettingsUpdate = (event: CustomEvent) => {
      if (event.detail?.enableGoldenAccents !== undefined) {
        setEnableGoldenAccents(event.detail.enableGoldenAccents)
      }
      if (event.detail?.autoRemoveFromWishlist !== undefined) {
        setAutoRemoveFromWishlist(event.detail.autoRemoveFromWishlist)
      }
      if (event.detail?.enableGoldenAccents === undefined && event.detail?.autoRemoveFromWishlist === undefined) {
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
  }, [collectionId])
  
  // Refetch settings when component becomes visible (handles navigation back to page)
  useEffect(() => {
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
  }, [])

  // Ready-made lists: is there a newer version to pull in?
  const recommendedId = (collection as (Collection & { recommendedCollectionId?: string | null }) | null)?.recommendedCollectionId
  useEffect(() => {
    if (!recommendedId) return
    let cancelled = false
    fetch(`/api/collections/${collectionId}/check-updates`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setUpdateStatus({ hasUpdate: !!data.hasUpdate, isCustomized: !!data.isCustomized })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [collectionId, recommendedId])

  // Which items exist with several covers (from Inducks), for the small badge on the tiles
  const [variantCounts, setVariantCounts] = useState<Record<string, number>>({})
  useEffect(() => {
    let cancelled = false
    fetch(`/api/collections/${collectionId}/variants`)
      .then((res) => (res.ok ? res.json() : {}))
      .then((data) => !cancelled && setVariantCounts(data ?? {}))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [collectionId])

  // Reload the list whenever the collection or sort/filter/search changes
  useEffect(() => {
    if (collection) resetAndLoad(listKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collection?.id, listKey])

  // Items are now sorted server-side, so we can use them directly
  const sortedItems = items

  const fetchCollection = async () => {
    try {
      // Try cache first
      const cached = CollectionCache.getCollection(collectionId)
      if (cached) {
        console.log('[CollectionDetail] Using cached collection data')
        setCollection(cached)
        setIsPublic(cached.isPublic || false)
        setShareToken(cached.shareToken || null)
        setTotalItemsCount(cached._count?.items || 0)
        const ownedCount = cached.ownedCount
        if (ownedCount !== undefined && ownedCount !== null) {
          setTotalOwnedCount(ownedCount)
        }
        setLoading(false)
        
        // Background fetch disabled to reduce API calls
        // Server-side cache handles freshness (30s TTL)
        // Only fetch if user explicitly refreshes
        if (false) { // Disabled: server cache handles freshness
          fetch(`/api/collections/${collectionId}`)
            .then(res => res.ok ? res.json() : null)
            .then(data => {
              if (data) {
                CollectionCache.setCollection(collectionId, data)
                // Update state if data changed significantly
                if (data._count?.items !== cached._count?.items || data.ownedCount !== cached.ownedCount) {
                  setTotalItemsCount(data._count?.items || 0)
                  if (data.ownedCount !== undefined && data.ownedCount !== null) {
                    setTotalOwnedCount(data.ownedCount)
                  }
                }
              }
            })
            .catch(() => {}) // Silently fail background update
        }
        return
      }

      // No cache, fetch from API
      const res = await fetch(`/api/collections/${collectionId}`)
      if (res.ok) {
        const data = await res.json()
        setCollection(data)
        // Share settings are now included in the collection response
        setIsPublic(data.isPublic || false)
        setShareToken(data.shareToken || null)
        setTotalItemsCount(data._count?.items || 0)
        // ownedCount is calculated efficiently by the API using a count query
        const ownedCount = (data as any).ownedCount
        console.log('[CollectionDetail] API returned ownedCount:', ownedCount, 'totalItems:', data._count?.items)
        if (ownedCount !== undefined && ownedCount !== null) {
          setTotalOwnedCount(ownedCount)
        } else {
          console.warn('[CollectionDetail] ownedCount not in API response, will calculate from items when loaded')
          // Don't set to 0 here - wait for items to load and calculate from them
          // The fallback in fetchItems will handle this
        }
        // Cache the result
        CollectionCache.setCollection(collectionId, data)
      }
    } catch (error) {
      console.error('Error fetching collection:', error)
    } finally {
      setLoading(false)
    }
  }

  const [itemsLoading, setItemsLoading] = useState(false)
  const [listTotal, setListTotal] = useState<number | null>(null)

  // Paging state for the current list key. A fresh object per list, so a
  // late response for an old list can never write into the new one.
  const loadStateRef = useRef({ key: '', page: 0, hasMore: true, loading: false })
  // One request per page at a time: prefetch and scroll share the same promise
  const inflightRef = useRef<Map<string, Promise<any>>>(new Map())
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  const requestPage = (key: string, page: number): Promise<any> => {
    const cached = CollectionCache.getItemsPage(collectionId, page, key)
    if (cached) return Promise.resolve(cached)
    const id = `${key}#${page}`
    const existing = inflightRef.current.get(id)
    if (existing) return existing
    const promise = fetch(`/api/collections/${collectionId}/items?page=${page}&limit=${ITEMS_PAGE_SIZE}&${itemsQuery(key)}`)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then(data => {
        CollectionCache.setItemsPage(collectionId, page, key, data.items, data.pagination)
        return data
      })
      .finally(() => inflightRef.current.delete(id))
    inflightRef.current.set(id, promise)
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
      setHasMoreItems(state.hasMore)
      setItemsPage(page)
      if (typeof data.pagination?.total === 'number') setListTotal(data.pagination.total)
      startTransition(() => {
        setItems(prev => {
          if (page === 1) return data.items
          const seen = new Set(prev.map(i => i.id))
          return [...prev, ...data.items.filter((i: Item) => !seen.has(i.id))]
        })
      })
      // Warm the next page so it is usually there before the user scrolls to it
      if (state.hasMore) requestPage(state.key, page + 1).catch(() => {})
    } catch (error) {
      console.error('Error fetching items:', error)
    } finally {
      state.loading = false
      if (loadStateRef.current === state) setItemsLoading(false)
    }
  }

  const resetAndLoad = (key: string) => {
    const state = { key, page: 0, hasMore: true, loading: false }
    loadStateRef.current = state
    setItemsLoading(false)
    const cachedPages = CollectionCache.getAllCachedPages(collectionId, key)
    if (cachedPages.length > 0) {
      const seen = new Set<string>()
      const restored: Item[] = []
      cachedPages.forEach(({ items: pageItems }) => {
        pageItems.forEach((i: Item) => {
          if (!seen.has(i.id)) { seen.add(i.id); restored.push(i) }
        })
      })
      const last = cachedPages[cachedPages.length - 1].pagination
      state.page = cachedPages.length
      state.hasMore = Boolean(last?.hasMore)
      setItems(restored)
      setItemsPage(state.page)
      setHasMoreItems(state.hasMore)
      setListTotal(typeof last?.total === 'number' ? last.total : null)
      return
    }
    setItems([])
    setItemsPage(0)
    setHasMoreItems(true)
    setListTotal(null)
    loadNextPage()
  }

  // Used after imports, cover changes and similar: drop caches and start over
  const fetchItems = () => {
    CollectionCache.invalidateCollection(collectionId)
    resetAndLoad(loadStateRef.current.key || listKey)
  }

  // Infinite scroll: a sentinel below the grid starts the next page early
  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !hasMoreItems) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(e => e.isIntersecting)) loadNextPage()
      },
      { rootMargin: '1200px 0px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length, hasMoreItems, viewMode])

  const toggleItemOwned = async (itemId: string, currentStatus: boolean) => {
    const newStatus = !currentStatus
    const item = items.find(i => i.id === itemId)
    
      // Optimistically update the UI immediately
      setItems(prev => prev.map(item => 
        item.id === itemId ? { ...item, isOwned: newStatus } : item
      ))
        // Update total owned count
        setTotalOwnedCount(prev => currentStatus ? prev - 1 : prev + 1)
        // Invalidate cache for this page - item status changed
        CollectionCache.invalidateCollection(collectionId)
    
    try {
      const res = await fetch(`/api/items/${itemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isOwned: newStatus }),
      })

      if (res.ok) {
        const data = await res.json()
        // If item was marked as owned and auto-remove is enabled, remove from wishlist
        const shouldRemoveFromWishlist = newStatus && autoRemoveFromWishlist && item?.isInWishlist
        
        // Update with server response to ensure sync
        setItems(prev => prev.map(item => 
          item.id === itemId ? { ...item, isOwned: data.isOwned, isInWishlist: shouldRemoveFromWishlist ? false : item.isInWishlist || (!data.isOwned && !!collection?.autoWishlist) } : item
        ))
        
        // If auto-remove is enabled and item was marked as owned, remove from wishlist
        if (shouldRemoveFromWishlist) {
          try {
            await fetch(`/api/wishlist/items?ids=${itemId}&byItemId=true`, {
              method: 'DELETE',
            })
            // Dispatch event to update wishlist page if open
            window.dispatchEvent(new CustomEvent('wishlist-updated'))
          } catch (error) {
            console.error('Error removing from wishlist:', error)
          }
        }
        
        // Show progress update
        const newOwned = data.isOwned ? totalOwnedCount + 1 : totalOwnedCount - 1
        const total = totalItemsCount
        const progress = total > 0 ? Math.round((newOwned / total) * 100) : 0
        const toastMessage = data.isOwned 
          ? (shouldRemoveFromWishlist 
              ? `Marked as owned and removed from wishlist! Progress: ${newOwned}/${total} (${progress}%)`
              : `Marked as owned! Progress: ${newOwned}/${total} (${progress}%)`)
          : `Removed from owned. Progress: ${newOwned}/${total} (${progress}%)`
        toast.success(toastMessage)
        
        // Handle achievements if any were unlocked
        if (data.newlyUnlockedAchievements && data.newlyUnlockedAchievements.length > 0) {
          setTimeout(() => {
            toast.success(`🎉 Achievement unlocked: ${data.newlyUnlockedAchievements.join(', ')}`, 7000)
          }, 500)
        }
      } else {
        // Revert on error
        setItems(prev => prev.map(item => 
          item.id === itemId ? { ...item, isOwned: currentStatus } : item
        ))
        setTotalOwnedCount(prev => currentStatus ? prev + 1 : prev - 1)
        // Invalidate cache on error too
        CollectionCache.invalidateCollection(collectionId)
        const error = await res.json()
        toast.error('Failed to update item status')
        console.error('Error updating item:', error)
      }
    } catch (error) {
      // Revert on error
      setItems(prev => prev.map(item => 
        item.id === itemId ? { ...item, isOwned: currentStatus } : item
      ))
      console.error('Error updating item:', error)
    }
  }

  const toggleWishlist = async (itemId: string, e?: React.MouseEvent) => {
    e?.stopPropagation()
    const item = items.find(i => i.id === itemId)
    if (!item || !collection) return
    
    const isCurrentlyInWishlist = item.isInWishlist || false
    const newWishlistStatus = !isCurrentlyInWishlist
    
    // Optimistically update the UI
    setItems(prev => prev.map(item => 
      item.id === itemId ? { ...item, isInWishlist: newWishlistStatus } : item
    ))
    
    try {
      if (newWishlistStatus) {
        // Add to wishlist
        const res = await fetch('/api/wishlist/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: [{
              itemId: item.id,
              collectionId: collectionId,
              itemName: item.name,
              itemNumber: item.number,
              itemImage: item.image,
              collectionName: collection?.name,
              notes: item.notes,
            }],
          }),
        })
        
        if (res.ok) {
          toast.success('Added to wishlist')
          window.dispatchEvent(new CustomEvent('wishlist-updated'))
        } else {
          // Revert on error
          setItems(prev => prev.map(item => 
            item.id === itemId ? { ...item, isInWishlist: isCurrentlyInWishlist } : item
          ))
          toast.error('Failed to add to wishlist')
        }
      } else {
        // Remove from wishlist
        const res = await fetch(`/api/wishlist/items?ids=${itemId}&byItemId=true`, {
          method: 'DELETE',
        })
        
        if (res.ok) {
          toast.success('Removed from wishlist')
          window.dispatchEvent(new CustomEvent('wishlist-updated'))
        } else {
          // Revert on error
          setItems(prev => prev.map(item => 
            item.id === itemId ? { ...item, isInWishlist: isCurrentlyInWishlist } : item
          ))
          toast.error('Failed to remove from wishlist')
        }
      }
    } catch (error) {
      console.error('Error toggling wishlist:', error)
      // Revert on error
      setItems(prev => prev.map(item => 
        item.id === itemId ? { ...item, isInWishlist: isCurrentlyInWishlist } : item
      ))
      toast.error('Failed to update wishlist')
    }
  }

  // Handle successful item addition from dialog
  const handleItemAdded = (newItem: any) => {
    // Invalidate cache - items have changed
    CollectionCache.invalidateCollection(collectionId)
    // Add the new item to the list
    setItems(prev => (prev.some(item => item.id === newItem.id) ? prev : [newItem, ...prev]))
    setTotalItemsCount(prev => prev + 1)
    fetchCollection()
    window.dispatchEvent(new Event('collectionsUpdated'))
    toast.success(`Added ${newItem.name}`)
    
    // Show achievement notification if any were unlocked
    if (newItem.newlyUnlockedAchievements && newItem.newlyUnlockedAchievements.length > 0) {
      setTimeout(() => {
        toast.success(`🎉 Achievement unlocked: ${newItem.newlyUnlockedAchievements.join(', ')}`, 7000)
      }, 500)
    }
  }

  const deleteItem = async (itemId: string) => {
    const confirmed = await showConfirm({
      title: 'Delete Item',
      message: 'Are you sure you want to delete this item?',
      type: 'warning',
      confirmText: 'Delete',
      cancelText: 'Cancel',
    })

    if (!confirmed) return

    try {
      const res = await fetch(`/api/items/${itemId}`, {
        method: 'DELETE',
      })

      if (res.ok) {
        // Invalidate cache - items have changed
        CollectionCache.invalidateCollection(collectionId)
        // Remove item from the list
        setItems(prev => prev.filter(item => item.id !== itemId))
        setTotalItemsCount(prev => Math.max(0, prev - 1))
        toast.success('Item deleted')
      } else {
        const errorData = await res.json().catch(() => ({ error: 'Failed to delete item' }))
        toast.error('Failed to delete item')
        showAlert({
          title: 'Error',
          message: errorData.error || 'Failed to delete item',
          type: 'error',
        })
        console.error('Error deleting item:', errorData)
      }
    } catch (error) {
      console.error('Error deleting item:', error)
      showAlert({
        title: 'Error',
        message: 'Failed to delete item. Please try again.',
        type: 'error',
      })
    }
  }

  const toggleSelection = (itemId: string) => {
    const newSelection = new Set(selectedItems)
    if (newSelection.has(itemId)) {
      newSelection.delete(itemId)
    } else {
      newSelection.add(itemId)
    }
    setSelectedItems(newSelection)
  }

  // Remembers the last item clicked, so Shift-click can select the range up to it
  const selectionAnchorRef = useRef<string | null>(null)

  const enterSelectionMode = (initial: Set<string>) => {
    setIsSelectionMode(true)
    setSelectedItemId(null)
    setSelectedItems(initial)
  }

  /** Plain click opens details; Cmd/Ctrl-click toggles one item, Shift-click selects a range */
  const handleItemClick = (itemId: string, e: React.MouseEvent) => {
    const anchorId = selectionAnchorRef.current ?? (isSelectionMode ? null : selectedItemId)
    if (e.shiftKey && anchorId) {
      const from = sortedItems.findIndex((i) => i.id === anchorId)
      const to = sortedItems.findIndex((i) => i.id === itemId)
      if (from !== -1 && to !== -1) {
        const [a, b] = from < to ? [from, to] : [to, from]
        const next = new Set(isSelectionMode ? selectedItems : [])
        sortedItems.slice(a, b + 1).forEach((i) => next.add(i.id))
        if (isSelectionMode) setSelectedItems(next)
        else enterSelectionMode(next)
        return
      }
    }
    if (e.metaKey || e.ctrlKey || e.shiftKey) {
      selectionAnchorRef.current = itemId
      if (isSelectionMode) toggleSelection(itemId)
      else enterSelectionMode(new Set(selectedItemId && selectedItemId !== itemId ? [selectedItemId, itemId] : [itemId]))
      return
    }
    if (isSelectionMode) {
      selectionAnchorRef.current = itemId
      toggleSelection(itemId)
    } else {
      setSelectedItemId(selectedItemId === itemId ? null : itemId)
    }
  }

  const selectAll = () => {
    if (collection) {
      setSelectedItems(new Set(items.map(item => item.id)))
    }
  }

  const clearSelection = () => {
    setSelectedItems(new Set())
  }

  const handleBulkDelete = async () => {
    if (selectedItems.size === 0) return

    const confirmed = await showConfirm({
      title: 'Delete Items',
      message: `Are you sure you want to delete ${selectedItems.size} item${selectedItems.size > 1 ? 's' : ''}?`,
      type: 'warning',
      confirmText: 'Delete',
      cancelText: 'Cancel',
    })

    if (!confirmed) return

    try {
      const res = await fetch('/api/items/bulk', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemIds: Array.from(selectedItems) }),
      })

      if (res.ok) {
        // Invalidate cache - items have changed
        CollectionCache.invalidateCollection(collectionId)
        fetchCollection()
        clearSelection()
        setIsSelectionMode(false)
        toast.success(`${selectedItems.size} item${selectedItems.size > 1 ? 's' : ''} deleted`)
      } else {
        const errorData = await res.json()
        showAlert({
          title: 'Error',
          message: errorData.error || 'Failed to delete items',
          type: 'error',
        })
      }
    } catch (error) {
      console.error('Error deleting items:', error)
      showAlert({
        title: 'Error',
        message: 'Failed to delete items. Please try again.',
        type: 'error',
      })
    }
  }

  const handleBulkMarkOwned = async (isOwned: boolean) => {
    if (selectedItems.size === 0) return

    const itemIdsArray = Array.from(selectedItems)
    const previousItems = [...items] // Store previous state for rollback

    // Calculate how many items will change ownership status
    const selectedCount = selectedItems.size
    const currentlyOwnedInSelection = items.filter(item => selectedItems.has(item.id) && item.isOwned).length
    const changeCount = isOwned 
      ? (selectedCount - currentlyOwnedInSelection) // Items that will become owned
      : -currentlyOwnedInSelection // Items that will become not owned

    // Optimistically update the UI immediately
    setItems(prev => prev.map(item => 
      selectedItems.has(item.id) ? { ...item, isOwned } : item
    ))
    // Update total owned count
    setTotalOwnedCount(prev => prev + changeCount)

    try {
      const res = await fetch('/api/items/bulk', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemIds: itemIdsArray, updates: { isOwned } }),
      })

      if (res.ok) {
        // Invalidate cache - items have changed
        CollectionCache.invalidateCollection(collectionId)
        clearSelection()
        if (isOwned && autoRemoveFromWishlist) {
          // Owned items leave the wishlist on the server; mirror that here
          setItems(prev => prev.map(item => (itemIdsArray.includes(item.id) ? { ...item, isInWishlist: false } : item)))
        }
        window.dispatchEvent(new Event('collectionsUpdated'))
        toast.success(`${itemIdsArray.length} item${itemIdsArray.length > 1 ? 's' : ''} marked as ${isOwned ? 'owned' : 'not owned'}`)
      } else {
        // Revert on error
        setItems(previousItems)
        // Revert the owned count change
        setTotalOwnedCount(prev => prev - changeCount)
        // Invalidate cache on error
        CollectionCache.invalidateCollection(collectionId)
        const errorData = await res.json()
        showAlert({
          title: 'Error',
          message: errorData.error || 'Failed to update items',
          type: 'error',
        })
      }
    } catch (error) {
      // Revert on error
      setItems(previousItems)
      setTotalOwnedCount(prev => prev - changeCount)
      // Invalidate cache on error
      CollectionCache.invalidateCollection(collectionId)
      console.error('Error updating items:', error)
      showAlert({
        title: 'Error',
        message: 'Failed to update items. Please try again.',
        type: 'error',
      })
    }
  }

  const handleBulkAddToWishlist = async () => {
    if (selectedItems.size === 0 || !collection) return

    try {
      const itemsToAdd = items
        .filter(item => selectedItems.has(item.id))
        .map(item => ({
          itemId: item.id,
          collectionId: collection.id,
          itemName: item.name,
          itemNumber: item.number,
          itemImage: item.image,
          collectionName: collection.name,
        }))

      const res = await fetch('/api/wishlist/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: itemsToAdd }),
      })

      if (res.ok) {
        // Dispatch event to refresh wishlist if open
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('wishlist-updated'))
        }
        clearSelection()
        setIsSelectionMode(false)
        showAlert({
          title: 'Success',
          message: `${selectedItems.size} item${selectedItems.size > 1 ? 's' : ''} added to wishlist!`,
          type: 'success',
        })
      } else {
        const errorData = await res.json()
        showAlert({
          title: 'Error',
          message: errorData.error || 'Failed to add items to wishlist',
          type: 'error',
        })
      }
    } catch (error) {
      console.error('Error adding items to wishlist:', error)
      showAlert({
        title: 'Error',
        message: 'Failed to add items to wishlist. Please try again.',
        type: 'error',
      })
    }
  }

  const saveItem = async (itemId: string, data: { name: string; number: number | null; notes: string | null; image: string | null; alternativeImages?: string[]; wear: string | null; personalRating: number | null; logDate: string | null; customFields?: Record<string, any> }) => {
    try {
      const updateData: any = { ...data }
      if (data.alternativeImages !== undefined) {
        updateData.alternativeImages = data.alternativeImages
      }
      const res = await fetch(`/api/items/${itemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData),
      })

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}))
        console.error('API Error:', errorData)
        throw new Error(errorData.error || `Failed to save item: ${res.status}`)
      }

      const result = await res.json()
      // Invalidate cache - item was updated
      CollectionCache.invalidateCollection(collectionId)
      // Update the item in the local state
      setItems(prev => prev.map(item => item.id === itemId ? result : item))
      return result
    } catch (error) {
      console.error('Error saving item:', error)
      throw error
    }
  }

  // Debounce the search box so typing doesn't fire a request per keystroke
  useEffect(() => {
    const t = setTimeout(() => setSearchQuery(searchInput.trim()), 300)
    return () => clearTimeout(t)
  }, [searchInput])

  // Detail panel keyboard: Escape closes, arrow keys step through items
  useEffect(() => {
    if (!selectedItemId) return
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
      if (document.querySelector('[role="dialog"]')) return
      if (e.key === 'Escape') {
        setSelectedItemId(null)
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const idx = sortedItems.findIndex(i => i.id === selectedItemId)
        if (idx === -1 || sortedItems.length === 0) return
        const step = e.key === 'ArrowRight' ? 1 : -1
        setSelectedItemId(sortedItems[(idx + step + sortedItems.length) % sortedItems.length].id)
        e.preventDefault()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedItemId, sortedItems])

  // Selection keyboard: Cmd/Ctrl+A selects everything loaded, Escape ends
  // selecting, Delete removes the selected items (after asking)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return
      if (document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]')) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a' && items.length > 0) {
        e.preventDefault()
        enterSelectionMode(new Set(items.map((i) => i.id)))
      } else if (e.key === 'Escape' && isSelectionMode) {
        e.preventDefault()
        setIsSelectionMode(false)
        clearSelection()
        selectionAnchorRef.current = null
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && isSelectionMode && selectedItems.size > 0) {
        e.preventDefault()
        handleBulkDelete()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (loading) {
    return (
      <>
        <Sidebar />
        <Navbar />
        <div className="min-h-screen bg-[var(--bg-primary)] lg:ml-64">
          <div className="container mx-auto px-6 py-8">
            {/* Header Skeleton */}
            <div className="mb-8 space-y-4 animate-pulse">
              <div className="h-8 bg-[var(--bg-tertiary)] rounded w-1/3"></div>
              <div className="h-4 bg-[var(--bg-tertiary)] rounded w-2/3"></div>
              <div className="h-2 bg-[var(--bg-tertiary)] rounded w-full"></div>
            </div>
            
            {/* Items Grid Skeleton */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {[...Array(12)].map((_, i) => (
                <ItemCardSkeleton key={i} />
              ))}
            </div>
          </div>
        </div>
      </>
    )
  }

  if (!collection) {
    return (
      <>
        <Sidebar />
        <Navbar />
        <div className="min-h-screen bg-[var(--bg-primary)] lg:ml-64 flex items-center justify-center">
          <div className="text-center text-[var(--text-secondary)]">Collection not found</div>
        </div>
      </>
    )
  }

  // Use total owned count from API instead of calculating from loaded items
  const ownedCount = totalOwnedCount
  const totalCount = totalItemsCount || items.length
  const progress = totalCount > 0 ? Math.round((ownedCount / totalCount) * 100) : 0

  const missingCount = Math.max(0, totalCount - ownedCount)
  const isFiltered = statusFilter !== 'all' || searchQuery !== ''
  const selectedIndex = selectedItemId ? sortedItems.findIndex(i => i.id === selectedItemId) : -1
  const selectedItem = selectedIndex >= 0 ? sortedItems[selectedIndex] : null
  const coverAspect = collection.coverImageAspectRatio ? collection.coverImageAspectRatio.replace(':', '/') : '2/3'

  // Tally strip: one tick per item, capped so huge collections stay readable
  const tickCount = Math.min(totalCount, 120)
  const ownedTicks = totalCount > 0 ? Math.round((ownedCount / totalCount) * tickCount) : 0

  const sortOptions: Array<{ value: typeof sortBy; label: string }> = [
    { value: 'number-asc', label: 'Number, low to high' },
    { value: 'number-desc', label: 'Number, high to low' },
    { value: 'name-asc', label: 'Name, A to Z' },
    { value: 'name-desc', label: 'Name, Z to A' },
    { value: 'owned', label: 'Owned first' },
    { value: 'not-owned', label: 'Missing first' },
    { value: 'rating-high', label: 'Rating, high to low' },
    { value: 'rating-low', label: 'Rating, low to high' },
    { value: 'date-new', label: 'Date, newest' },
    { value: 'date-old', label: 'Date, oldest' },
  ]

  const isUnoptimizedImage = (src: string) =>
    src.startsWith('/ltbcover/') ||
    src.includes('localhost') ||
    src.includes('tcgdx') ||
    src.includes('comicvine') ||
    src.includes('tcgdex') ||
    src.toLowerCase().includes('ygoprodeck')

  const getAltImages = (item: Item): string[] => {
    try {
      const parsed = item.alternativeImages ? JSON.parse(item.alternativeImages) : []
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }

  // Fields shown in the detail panel, empty ones left out
  const getDetailFields = (item: Item): Array<{ label: string; value: string }> => {
    const fields: Array<{ label: string; value: string }> = []
    if (item.wear) fields.push({ label: 'Condition', value: item.wear })
    if (item.personalRating) fields.push({ label: 'Your rating', value: `${item.personalRating} of 10` })
    if (item.logDate) fields.push({ label: 'Date', value: new Date(item.logDate).toLocaleDateString() })
    const templateFields = getTemplateFieldsForCollection(collection)
    const customFields = getItemCustomFields(item)
    templateFields.forEach((fieldDef) => {
      const value = customFields[fieldDef.id]
      if (value === undefined || value === null || value === '') return
      let displayValue = String(value)
      if (fieldDef.type === 'date') {
        try { displayValue = new Date(value).toLocaleDateString() } catch {}
      }
      fields.push({ label: fieldDef.label, value: displayValue })
    })
    return fields
  }

  /** Missing items go on the wishlist by themselves, or stop doing so */
  const toggleAutoWishlist = async () => {
    if (!collection) return
    const enabled = !collection.autoWishlist
    try {
      const res = await fetch(`/api/collections/${collection.id}/auto-wishlist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      })
      if (!res.ok) throw new Error()
      setCollection({ ...collection, autoWishlist: enabled })
      setItems((prev) => prev.map((i) => (i.isOwned ? i : { ...i, isInWishlist: enabled || undefined })))
      window.dispatchEvent(new CustomEvent('wishlist-changed'))
      toast.success(enabled ? 'Missing items are now on your wishlist' : 'Missing items no longer go on your wishlist by themselves')
    } catch {
      toast.error('Could not change the wishlist setting')
    }
  }

  /** Make this the main collection, shown first in the sidebar and the overview */
  const togglePinned = async () => {
    if (!collection) return
    const pinned = !collection.isPinned
    try {
      const res = await fetch(`/api/collections/${collection.id}/pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pinned }),
      })
      if (!res.ok) throw new Error()
      setCollection({ ...collection, isPinned: pinned })
      window.dispatchEvent(new CustomEvent('collectionsUpdated'))
      toast.success(pinned ? 'Pinned as your main collection' : 'No longer pinned')
    } catch {
      toast.error('Could not change the pin')
    }
  }

  const toggleShare = async () => {
    try {
      const res = await fetch(`/api/collections/${collection.id}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublic: !isPublic }),
      })
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}))
        throw new Error(errorData.error || `HTTP ${res.status}`)
      }
      const data = await res.json()
      setIsPublic(data.isPublic)
      setShareToken(data.shareToken)
      toast.success(data.isPublic ? 'Collection is now public' : 'Collection is now private')
    } catch (error) {
      console.error('Error toggling public status:', error)
      showAlert({
        title: 'Error',
        message: error instanceof Error ? error.message : 'Failed to update collection visibility.',
        type: 'error',
      })
    }
  }

  const handleSyncConfirm = async (preserveCustomizations: boolean) => {
    setSyncing(true)
    try {
      const res = await fetch(`/api/collections/${collectionId}/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preserveCustomizations }),
      })
      if (!res.ok) {
        const error = await res.json().catch(() => ({}))
        throw new Error(error.error || 'The collection could not be updated.')
      }
      setUpdateStatus({ hasUpdate: false, isCustomized: preserveCustomizations })
      setShowSyncDialog(false)
      CollectionCache.invalidateCollection(collectionId)
      await fetchCollection()
      resetAndLoad(listKey)
      window.dispatchEvent(new CustomEvent('collectionsUpdated'))
      toast.success('Up to date with the ready-made list')
    } catch (error) {
      showAlert({ title: 'Update failed', message: error instanceof Error ? error.message : 'The collection could not be updated.', type: 'error' })
    } finally {
      setSyncing(false)
    }
  }

  const handleDeleteCollection = async () => {
    const confirmed = await showConfirm({
      title: 'Delete this collection?',
      message: `“${collection.name}” and its ${totalCount.toLocaleString()} items will be deleted. You cannot undo this.`,
      type: 'warning',
      confirmText: 'Delete collection',
      cancelText: 'Cancel',
    })
    if (!confirmed) return
    try {
      const res = await fetch(`/api/collections/${collectionId}`, { method: 'DELETE' })
      if (!res.ok) {
        const error = await res.json().catch(() => ({}))
        throw new Error(error.error || 'The collection could not be deleted.')
      }
      CollectionCache.invalidateCollection(collectionId)
      window.dispatchEvent(new CustomEvent('collectionsUpdated'))
      toast.success('Collection deleted')
      router.push('/')
    } catch (error) {
      showAlert({ title: 'Could not delete', message: error instanceof Error ? error.message : 'The collection could not be deleted.', type: 'error' })
    }
  }

  const copyShareLink = () => {
    if (!shareToken) return
    navigator.clipboard.writeText(`${window.location.origin}/collections/share/${shareToken}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
    toast.success('Share link copied')
  }

  const stepSelection = (step: number) => {
    if (sortedItems.length === 0) return
    const current = selectedIndex >= 0 ? selectedIndex : 0
    setSelectedItemId(sortedItems[(current + step + sortedItems.length) % sortedItems.length].id)
  }

  const kbd = 'mx-0.5 rounded border border-[var(--cv-line-strong)] px-1 py-px font-sans text-[11px] text-[var(--cv-ink-2)]'
  const modKey = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'
  const iconBtn = 'inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--cv-line-strong)] text-[var(--cv-ink)] transition-colors hover:bg-[var(--cv-raised)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cv-accent)]'
  const pillBtn = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-[18px] py-2.5 text-[15px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cv-accent)]'
  const primaryBtn = `${pillBtn} bg-[var(--cv-accent)] font-semibold text-[var(--cv-accent-ink)] hover:bg-[var(--cv-accent-hover)]`
  const ghostBtn = `${pillBtn} border border-[var(--cv-line-strong)] text-[var(--cv-ink)] hover:bg-[var(--cv-raised)]`

  return (
    <>
      <Sidebar />
      <Navbar />
      <div className={`cv min-h-screen text-[15px] leading-normal lg:ml-64`}>
        <div className="mx-auto max-w-[1600px] px-4 pb-16 pt-7 sm:px-8 lg:px-10">
          <nav aria-label="Breadcrumb" className="text-sm text-[var(--cv-muted)]">
            <button type="button" onClick={() => router.push('/')} className="inline-flex items-center gap-1.5 hover:text-[var(--cv-ink)]">
              <ArrowLeft className="h-4 w-4" />
              {t('nav.yourCollections')}
            </button>
            {collection.category && <span> / {collection.category}</span>}
          </nav>

          <header className="mt-2 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
            <div className="min-w-0 flex-[1_1_420px]">
              <h1 className="cv-display m-0 break-words text-[34px] font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-[48px]">
                {collection.name}
              </h1>
              {(collection.description || isPublic) && (
                <p className="mt-1.5 break-words text-[var(--cv-muted)]">
                  {collection.description}
                  {collection.description && isPublic ? ' ' : ''}
                  {isPublic && <span className="text-[var(--cv-cobalt)]">Public.</span>}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <button type="button" onClick={() => setShowShareMenu(!showShareMenu)} className={ghostBtn} aria-expanded={showShareMenu} aria-haspopup="dialog">
                  {isPublic ? <LinkIcon className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
                  {isPublic ? 'Public' : 'Share'}
                </button>
                {showShareMenu && (
                  <>
                    <div className="fixed inset-0 z-20" onClick={() => setShowShareMenu(false)} aria-hidden="true" />
                    <div role="dialog" aria-label="Share this collection" onKeyDown={(e) => e.key === 'Escape' && setShowShareMenu(false)} className="absolute left-0 top-full z-30 mt-2 w-[min(300px,calc(100vw-2rem))] sm:left-auto sm:right-0 rounded-xl border border-[var(--cv-line)] bg-[var(--cv-panel)] p-4 shadow-xl">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-semibold">Public link</div>
                          <p className="mt-0.5 text-sm text-[var(--cv-muted)]">
                            {isPublic ? 'Anyone with the link can look, nobody can change anything.' : 'Only you can see this collection right now.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isPublic}
                          aria-label="Public link"
                          onClick={toggleShare}
                          className={`relative mt-1 h-6 w-11 shrink-0 rounded-full transition-colors ${isPublic ? 'bg-[var(--cv-accent)]' : 'bg-[var(--cv-line-strong)]'}`}
                        >
                          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] ${isPublic ? 'left-[22px]' : 'left-0.5'}`} />
                        </button>
                      </div>
                      {isPublic && shareToken && (
                        <button type="button" onClick={copyShareLink} className={`${primaryBtn} mt-4 w-full justify-center`}>
                          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                          {copied ? 'Link copied' : 'Copy link'}
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
              <div className="inline-flex">
                <button type="button" onClick={() => setShowAddItemDialog(true)} className={`${primaryBtn} rounded-r-none pr-3.5`}>
                  <Plus className="h-4 w-4" />
                  Add item
                </button>
                <ActionMenu
                  label="More ways to add"
                  triggerClassName={`${primaryBtn} rounded-l-none border-l border-[color-mix(in_srgb,var(--cv-accent-ink)_25%,transparent)] px-2.5`}
                  menuClassName="w-64"
                  entries={[
                    { label: 'Add one item', icon: Plus, onClick: () => setShowAddItemDialog(true) },
                    { label: 'Add several at once', hint: 'Paste or import a whole list', icon: Upload, onClick: () => setShowBulkImport(true) },
                  ]}
                >
                  <ChevronDown className="h-4 w-4" />
                </ActionMenu>
              </div>
              <ActionMenu
                label="More options"
                triggerClassName={iconBtn}
                entries={[
                  ...(updateStatus?.hasUpdate ? [{ label: 'Get the latest version', hint: 'The ready-made list has changed', icon: RefreshCw, onClick: () => setShowSyncDialog(true) }, 'divider' as const] : []),
                  collection.isPinned
                    ? { label: 'Unpin', hint: 'No longer your main collection', icon: PinOff, onClick: togglePinned }
                    : { label: 'Pin as main collection', hint: 'Always first in the sidebar and overview', icon: Pin, onClick: togglePinned },
                  { label: 'Edit details', hint: 'Name, cover, fields', icon: Edit, onClick: () => setShowEditCollection(true) },
                  { label: 'Find missing covers', icon: ImageIcon, onClick: () => setShowMissingImagesDialog(true) },
                  collection.autoWishlist
                    ? { label: 'Stop adding missing items to wishlist', hint: 'Items you added by hand stay', icon: Heart, onClick: toggleAutoWishlist }
                    : { label: 'Missing items to wishlist', hint: 'Automatically, also new volumes', icon: Heart, onClick: toggleAutoWishlist },
                  'divider',
                  { label: 'Download as CSV', hint: 'Opens in Excel or Numbers', icon: Download, onClick: () => window.open(`/api/collections/${collection.id}/export?format=csv`, '_blank') },
                  { label: 'Download as JSON', icon: Download, onClick: () => window.open(`/api/collections/${collection.id}/export?format=json`, '_blank') },
                  'divider',
                  { label: 'Delete collection', icon: Trash2, danger: true, onClick: handleDeleteCollection },
                ]}
              >
                <MoreHorizontal className="h-4 w-4" />
              </ActionMenu>
            </div>
          </header>

          {updateStatus?.hasUpdate && (
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-[color-mix(in_srgb,var(--cv-cobalt)_45%,transparent)] bg-[color-mix(in_srgb,var(--cv-cobalt)_12%,transparent)] px-[22px] py-3.5">
              <RefreshCw className="h-5 w-5 shrink-0 text-[var(--cv-cobalt)]" aria-hidden="true" />
              <p className="min-w-0 flex-[1_1_260px] text-sm text-[var(--cv-ink-2)]">
                <strong className="font-semibold text-[var(--cv-ink)]">The ready-made list has changed.</strong> Get the new name, cover or details. Your ticks and notes stay.
              </p>
              <button type="button" onClick={() => setShowSyncDialog(true)} className={ghostBtn}>Get the latest version</button>
            </div>
          )}

          <section aria-label="Progress" className="mb-7 mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl bg-[var(--cv-panel)] px-[22px] py-[18px]">
            <div className="cv-display text-[44px] font-extrabold leading-none tracking-[-0.03em] text-[var(--cv-accent-text)]">{progress}%</div>
            <div className="min-w-0 flex-[1_1_360px]">
              <div className="text-sm text-[var(--cv-ink-2)]">
                <strong className="font-semibold text-[var(--cv-ink)]">{ownedCount} of {totalCount}</strong> on your shelf, {missingCount} still missing
              </div>
              {tickCount > 0 && (
                <div aria-hidden="true" className="mt-2 flex gap-[2px]">
                  {Array.from({ length: tickCount }).map((_, i) => (
                    <span
                      key={i}
                      className="h-3.5 min-w-[2px] flex-1 rounded-[1px]"
                      style={{ background: i < ownedTicks ? 'var(--cv-accent)' : 'var(--cv-track)' }}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>

          <div className="mb-[22px] flex flex-wrap items-center gap-x-4 gap-y-3">
            <div role="group" aria-label="Show" className="inline-flex gap-1 rounded-full bg-[var(--cv-panel)] p-1">
              {([
                ['all', `All ${totalCount}`],
                ['owned', `On shelf ${ownedCount}`],
                ['missing', `Missing ${missingCount}`],
              ] as const).map(([value, label]) => {
                const on = statusFilter === value
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setStatusFilter(value)}
                    className={`min-h-[38px] rounded-full px-4 py-2 text-[15px] font-medium transition-colors ${
                      on ? 'bg-[var(--cv-ink)] text-[var(--cv-ground)]' : 'text-[var(--cv-ink-2)] hover:text-[var(--cv-ink)]'
                    }`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
            <label className="flex min-h-[44px] max-w-[360px] flex-[1_1_220px] items-center gap-2.5 rounded-full bg-[var(--cv-panel)] px-4">
              <Search className="h-4 w-4 shrink-0 text-[var(--cv-muted)]" aria-hidden="true" />
              <span className="sr-only">Find in this collection</span>
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Name, number or note"
                className="min-w-0 flex-1 bg-transparent text-[var(--cv-ink)] placeholder:text-[var(--cv-faint)] focus:outline-none"
              />
            </label>
            <div className="ml-auto flex items-center gap-2">
              <div className="relative">
                <button type="button" onClick={() => setShowSortMenu(!showSortMenu)} className={ghostBtn} aria-expanded={showSortMenu}>
                  <ArrowUpDown className="h-4 w-4" />
                  <span className="hidden sm:inline">{sortOptions.find(o => o.value === sortBy)?.label ?? 'Sort'}</span>
                  <span className="sm:hidden">Sort</span>
                </button>
                {showSortMenu && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setShowSortMenu(false)} />
                    <div role="menu" className="absolute right-0 top-full z-20 mt-2 w-56 overflow-hidden rounded-xl border border-[var(--cv-line)] bg-[var(--cv-panel)] py-1 shadow-lg">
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
              <button
                type="button"
                onClick={() => { setIsSelectionMode(!isSelectionMode); clearSelection() }}
                className={iconBtn}
                aria-pressed={isSelectionMode}
                aria-label="Select several items"
                title={`Select several items (or ${typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'}-click a cover)`}
              >
                <CheckSquare2 className="h-4 w-4" />
              </button>
              <div role="group" aria-label="View" className="inline-flex gap-1 rounded-full bg-[var(--cv-panel)] p-1">
                <button type="button" aria-pressed={viewMode === 'cover'} aria-label="Cover view" title="Cover view" onClick={() => setViewMode('cover')} className={`inline-flex h-9 w-9 items-center justify-center rounded-full ${viewMode === 'cover' ? 'bg-[var(--cv-ink)] text-[var(--cv-ground)]' : 'text-[var(--cv-ink-2)]'}`}>
                  <Grid3x3 className="h-4 w-4" />
                </button>
                <button type="button" aria-pressed={viewMode === 'list'} aria-label="List view" title="List view" onClick={() => setViewMode('list')} className={`inline-flex h-9 w-9 items-center justify-center rounded-full ${viewMode === 'list' ? 'bg-[var(--cv-ink)] text-[var(--cv-ground)]' : 'text-[var(--cv-ink-2)]'}`}>
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {isSelectionMode && (
            <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl bg-[var(--cv-panel)] px-4 py-3">
              <span className="mr-2 text-sm text-[var(--cv-ink-2)]">{selectedItems.size} selected</span>
              <span className="hidden text-xs text-[var(--cv-muted)] lg:inline">
                <kbd className={kbd}>Shift</kbd> click for a range, <kbd className={kbd}>{modKey}</kbd><kbd className={kbd}>A</kbd> for all, <kbd className={kbd}>Esc</kbd> to stop
              </span>
              <button type="button" onClick={selectAll} className={ghostBtn}>Select all loaded</button>
              {selectedItems.size > 0 && (
                <>
                  <button type="button" onClick={() => handleBulkMarkOwned(true)} className={ghostBtn}><Check className="h-4 w-4" />Mark owned</button>
                  <button type="button" onClick={() => handleBulkMarkOwned(false)} className={ghostBtn}><X className="h-4 w-4" />Mark missing</button>
                  <button type="button" onClick={handleBulkAddToWishlist} className={ghostBtn}><Heart className="h-4 w-4" />Add to wishlist</button>
                  <button type="button" onClick={handleBulkDelete} className={`${pillBtn} border border-[#E5484D] text-[#E5484D] hover:bg-[#E5484D]/10`}><Trash2 className="h-4 w-4" />Delete</button>
                </>
              )}
              <button type="button" onClick={() => { setIsSelectionMode(false); clearSelection() }} className={`${ghostBtn} ml-auto`}>Done</button>
            </div>
          )}

          <div className="flex items-start gap-7">
          <div className="min-w-0 flex-1">
            {items.length === 0 && !loading && !itemsLoading && !isFiltered && (
              <div className="rounded-2xl bg-[var(--cv-panel)] px-6 py-16 text-center">
                <Package className="mx-auto mb-6 h-14 w-14 text-[var(--cv-faint)]" />
                <h2 className="cv-display mb-3 text-2xl font-bold">This collection is empty</h2>
                <p className="mx-auto mb-6 max-w-md text-[var(--cv-muted)]">
                  Add your first item, or use bulk add to paste in a whole list at once.
                </p>
                <div className="flex flex-col justify-center gap-3 sm:flex-row">
                  <button type="button" onClick={() => setShowAddItemDialog(true)} className={primaryBtn}><Plus className="h-4 w-4" />Add first item</button>
                  <button type="button" onClick={() => setShowBulkImport(true)} className={ghostBtn}><Upload className="h-4 w-4" />Bulk add</button>
                </div>
              </div>
            )}
            {items.length === 0 && !loading && !itemsLoading && isFiltered && (
              <div className="rounded-2xl bg-[var(--cv-panel)] px-6 py-14 text-center">
                <h2 className="cv-display mb-2 text-xl font-bold">Nothing matches</h2>
                <p className="mb-5 text-[var(--cv-muted)]">
                  {searchQuery ? `No ${statusFilter === 'all' ? '' : statusFilter === 'owned' ? 'owned ' : 'missing '}items match “${searchQuery}”.` : statusFilter === 'owned' ? 'You don’t own anything from this collection yet.' : 'Nothing missing. You have them all.'}
                </p>
                <button type="button" onClick={() => { setStatusFilter('all'); setSearchInput(''); setSearchQuery('') }} className={ghostBtn}>Show all items</button>
              </div>
            )}
            {items.length === 0 && (loading || itemsLoading) && (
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
              <div className="grid gap-x-4 gap-y-[22px]" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${selectedItem ? 116 : 132}px, 1fr))` }}>
                {sortedItems.map((item, index) => {
                  const isSelected = selectedItemId === item.id
                  const isChecked = isSelectionMode && selectedItems.has(item.id)
                  return (
                    <div
                      key={item.id}
                      className="group relative"
                      style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 280px' }}
                    >
                      <button
                        type="button"
                        onClick={(e) => handleItemClick(item.id, e)}
                        onMouseDown={(e) => e.shiftKey && e.preventDefault()}
                        aria-pressed={isSelectionMode ? isChecked : isSelected}
                        aria-label={`${item.number !== null ? `No. ${item.number}, ` : ''}${item.name}, ${item.isOwned ? 'on your shelf' : 'missing'}`}
                        className="flex w-full flex-col gap-2 text-left focus-visible:outline-none"
                      >
                        <span
                          className={`relative block w-full overflow-hidden rounded bg-[var(--cv-panel)] outline-offset-[3px] group-focus-visible:outline ${
                            isSelected || isChecked ? 'outline outline-2 outline-[var(--cv-accent)]' : ''
                          }`}
                          style={{ aspectRatio: coverAspect }}
                        >
                          {shownCover(item) ? (
                            <Image
                              src={shownCover(item)!}
                              alt=""
                              fill
                              sizes="(max-width: 640px) 45vw, (max-width: 1200px) 22vw, 180px"
                              className="object-cover transition-[filter,opacity] duration-200"
                              style={item.isOwned ? undefined : { filter: 'grayscale(1)', opacity: 0.42 }}
                              loading="lazy"
                              unoptimized={isUnoptimizedImage(shownCover(item)!)}
                            />
                          ) : (
                            <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-3 text-center" style={item.isOwned ? undefined : { opacity: 0.55 }}>
                              {item.number !== null && <span className="cv-display text-2xl font-extrabold text-[var(--cv-muted)]">{item.number}</span>}
                              <span className="line-clamp-3 text-xs text-[var(--cv-faint)]">{item.name}</span>
                            </span>
                          )}
                          {!item.isOwned && (
                            <>
                              <span className="pointer-events-none absolute inset-0 rounded border-[1.5px] border-dashed border-[#8E8B84]" />
                              <span className="absolute left-2 top-2 rounded-full bg-[var(--cv-ground)] px-2 py-0.5 text-[11px] font-semibold text-[var(--cv-ink)]">Missing</span>
                            </>
                          )}
                          {(() => {
                            // The cover variant the user picked, e.g. "B" from "de/LTB 598B"
                            const letter = String(getItemCustomFields(item).coverVariant ?? '').match(/\d([A-Z]{1,2})$/)?.[1]
                            const count = variantCounts[item.id]
                            if (letter)
                              return (
                                <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-[var(--cv-accent)] px-2 py-0.5 text-[11px] font-bold text-[var(--cv-accent-ink)]" title={`Your cover: ${letter}`}>
                                  <Layers className="h-3 w-3" aria-hidden="true" />
                                  {letter}
                                </span>
                              )
                            return count ? (
                              <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--cv-ground)_85%,transparent)] px-2 py-0.5 text-[11px] font-semibold text-[var(--cv-ink)]" title={`${count} covers`}>
                                <Layers className="h-3 w-3" aria-hidden="true" />
                                {count}
                                <span className="sr-only"> covers</span>
                              </span>
                            ) : null
                          })()}
                          {item.isInWishlist && !item.isOwned && (
                            <span className="absolute bottom-2 left-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--cv-cobalt)]" title="On your wishlist">
                              <Heart className="h-3 w-3 fill-white text-white" aria-hidden="true" />
                              <span className="sr-only">On your wishlist</span>
                            </span>
                          )}
                        </span>
                        <span className="flex justify-between gap-2 text-[13px] text-[var(--cv-muted)]">
                          <span className="line-clamp-2 min-w-0 break-words">{item.name}</span>
                          {item.number !== null && <span className="shrink-0">No. {item.number}</span>}
                        </span>
                      </button>
                      {isSelectionMode ? (
                        <span aria-hidden="true" className={`pointer-events-none absolute right-[7px] top-[7px] flex h-[22px] w-[22px] items-center justify-center rounded-md border-2 ${isChecked ? 'border-[var(--cv-accent)] bg-[var(--cv-accent)]' : 'border-[var(--cv-ink)] bg-[var(--cv-ground)]/80'}`}>
                          {isChecked && <Check className="h-3 w-3 text-[var(--cv-accent-ink)]" strokeWidth={3} />}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleItemOwned(item.id, item.isOwned)}
                          aria-label={item.isOwned ? `Mark ${item.name} as missing` : `Mark ${item.name} as owned`}
                          title={item.isOwned ? 'Mark as missing' : 'Mark as owned'}
                          className={`absolute right-[5px] top-[5px] flex h-[26px] w-[26px] items-center justify-center rounded-full transition-opacity ${
                            item.isOwned
                              ? 'bg-[var(--cv-accent)] text-[var(--cv-accent-ink)]'
                              : 'border-2 border-[var(--cv-ink)] bg-[var(--cv-ground)]/80 text-[var(--cv-ink)] opacity-0 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100'
                          }`}
                        >
                          <Check className="h-3 w-3" strokeWidth={3} />
                        </button>
                      )}
                    </div>
                  )
                })}
                {hasMoreItems && Array.from({ length: 6 }).map((_, i) => (
                  <div key={`placeholder-${i}`} aria-hidden="true" className="animate-pulse">
                    <div className="rounded bg-[var(--cv-panel)]" style={{ aspectRatio: coverAspect }} />
                    <div className="mt-2 h-3 w-2/3 rounded bg-[var(--cv-panel)]" />
                  </div>
                ))}
              </div>
            )}
            {items.length > 0 && viewMode === 'list' && (
              <ul className="divide-y divide-[var(--cv-line)] overflow-visible rounded-xl bg-[var(--cv-panel)]">
                {sortedItems.map((item) => {
                  const isSelected = selectedItemId === item.id
                  const isChecked = isSelectionMode && selectedItems.has(item.id)
                  return (
                    <li
                      key={item.id}
                      className={`group relative flex items-center gap-3 px-3 py-2.5 first:rounded-t-xl last:rounded-b-xl sm:px-4 ${isSelected || isChecked ? 'bg-[var(--cv-raised)]' : 'hover:bg-[var(--cv-raised)]'}`}
                    >
                      {isSelectionMode ? (
                        <span aria-hidden="true" className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border-2 ${isChecked ? 'border-[var(--cv-accent)] bg-[var(--cv-accent)]' : 'border-[var(--cv-line-strong)]'}`}>
                          {isChecked && <Check className="h-3 w-3 text-[var(--cv-accent-ink)]" strokeWidth={3} />}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleItemOwned(item.id, item.isOwned)}
                          aria-label={item.isOwned ? `Mark ${item.name} as missing` : `Mark ${item.name} as owned`}
                          title={item.isOwned ? 'Mark as missing' : 'Mark as owned'}
                          className={`relative z-10 flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full transition-colors ${
                            item.isOwned ? 'bg-[var(--cv-accent)] text-[var(--cv-accent-ink)]' : 'border-2 border-[var(--cv-line-strong)] text-transparent hover:border-[var(--cv-ink)] hover:text-[var(--cv-ink)]'
                          }`}
                        >
                          <Check className="h-3 w-3" strokeWidth={3} />
                        </button>
                      )}
                      <span className="relative block w-8 shrink-0 overflow-hidden rounded-[3px] bg-[var(--cv-raised)]" style={{ aspectRatio: coverAspect }}>
                        {shownCover(item) && (
                          <Image
                            src={shownCover(item)!}
                            alt=""
                            fill
                            sizes="64px"
                            className="object-cover"
                            style={item.isOwned ? undefined : { filter: 'grayscale(1)', opacity: 0.5 }}
                            loading="lazy"
                            unoptimized={isUnoptimizedImage(shownCover(item)!)}
                          />
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleItemClick(item.id, e)}
                        onMouseDown={(e) => e.shiftKey && e.preventDefault()}
                        aria-pressed={isSelectionMode ? isChecked : isSelected}
                        className="min-w-0 flex-1 text-left after:absolute after:inset-0 focus-visible:outline-none"
                      >
                        <span className={`block truncate font-medium ${item.isOwned ? '' : 'text-[var(--cv-ink-2)]'}`}>
                          {item.number !== null && <span className="mr-2 text-[var(--cv-muted)]">No. {item.number}</span>}
                          {item.name}
                        </span>
                        {item.notes && <span className="block truncate text-sm text-[var(--cv-muted)]">{item.notes}</span>}
                      </button>
                      {!isSelectionMode && (
                        <div className="relative z-10 flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => toggleWishlist(item.id, e)}
                            aria-label={item.isInWishlist ? `Remove ${item.name} from wishlist` : `Add ${item.name} to wishlist`}
                            title={item.isInWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
                            aria-pressed={!!item.isInWishlist}
                            className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition-opacity hover:bg-[var(--cv-line)] ${
                              item.isInWishlist ? 'text-[var(--cv-cobalt)]' : 'text-[var(--cv-muted)] opacity-0 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100'
                            } ${item.isOwned && !item.isInWishlist ? 'hidden' : ''}`}
                          >
                            <Heart className={`h-4 w-4 ${item.isInWishlist ? 'fill-current' : ''}`} />
                          </button>
                          <ActionMenu
                            label={`Options for ${item.name}`}
                            triggerClassName="inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--cv-muted)] hover:bg-[var(--cv-line)] hover:text-[var(--cv-ink)]"
                            menuClassName="w-52"
                            entries={[
                              { label: 'Edit details', icon: Edit, onClick: () => setEditingItem(item) },
                              { label: item.isInWishlist ? 'Remove from wishlist' : 'Add to wishlist', icon: Heart, onClick: () => toggleWishlist(item.id) },
                              'divider',
                              { label: 'Delete item', icon: Trash2, danger: true, onClick: () => deleteItem(item.id) },
                            ]}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </ActionMenu>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
            {items.length > 0 && (
              <div ref={sentinelRef} className="pt-6 text-center text-sm text-[var(--cv-faint)]" aria-live="polite">
                {hasMoreItems
                  ? `Showing ${items.length.toLocaleString()} of ${(listTotal ?? totalCount).toLocaleString()}`
                  : items.length > 60 ? `All ${items.length.toLocaleString()} shown` : null}
              </div>
            )}
          </div>

          {selectedItem && !isSelectionMode && (
            <>
              <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setSelectedItemId(null)} aria-hidden="true" />
              <section
                key={selectedItem.id}
                aria-label="Item details"
                className="cv-panel fixed inset-x-0 bottom-0 z-50 max-h-[85vh] overflow-y-auto rounded-t-2xl bg-[var(--cv-panel)] p-5 shadow-2xl lg:sticky lg:inset-auto lg:top-24 lg:z-auto lg:max-h-[calc(100vh-7rem)] lg:w-[360px] lg:shrink-0 lg:rounded-[14px] lg:shadow-none"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => stepSelection(-1)} aria-label="Previous item" className={iconBtn}><ChevronLeft className="h-4 w-4" /></button>
                    <button type="button" onClick={() => stepSelection(1)} aria-label="Next item" className={iconBtn}><ChevronRight className="h-4 w-4" /></button>
                  </div>
                  <button type="button" onClick={() => setSelectedItemId(null)} aria-label="Close details" className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--cv-line)] text-[var(--cv-ink)] hover:bg-[var(--cv-line-strong)]"><X className="h-4 w-4" /></button>
                </div>
                <div className="mt-[18px] flex gap-4">
                  <div className="relative w-[120px] shrink-0 overflow-hidden rounded bg-[var(--cv-raised)]" style={{ aspectRatio: coverAspect }}>
                    {shownCover(selectedItem) ? (
                      <Image
                        src={shownCover(selectedItem)!}
                        alt={`Cover of ${selectedItem.name}`}
                        fill
                        sizes="240px"
                        className="object-cover"
                        style={selectedItem.isOwned ? undefined : { filter: 'grayscale(1)', opacity: 0.42 }}
                        unoptimized={isUnoptimizedImage(shownCover(selectedItem)!)}
                      />
                    ) : (
                      <span className="absolute inset-0 flex items-center justify-center text-xs text-[var(--cv-faint)]">No cover</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    {selectedItem.number !== null && <div className="text-[13px] text-[var(--cv-muted)]">No. {selectedItem.number}</div>}
                    <h2 className="cv-display mb-0.5 mt-1 break-words text-[26px] font-extrabold leading-[1.05] tracking-[-0.02em]">{selectedItem.name}</h2>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <span className={`inline-block rounded-full px-3 py-1 text-[13px] font-semibold ${selectedItem.isOwned ? 'bg-[var(--cv-accent)] text-[var(--cv-accent-ink)]' : 'bg-[var(--cv-line)] text-[var(--cv-ink)]'}`}>
                        {selectedItem.isOwned ? 'On your shelf' : 'Missing'}
                      </span>
                      {selectedItem.isInWishlist && (
                        <span className="inline-block rounded-full bg-[var(--cv-cobalt)] px-3 py-1 text-[13px] font-semibold text-white">On wishlist</span>
                      )}
                    </div>
                  </div>
                </div>
                {(() => {
                  const fields = getDetailFields(selectedItem)
                  const altCount = getAltImages(selectedItem).length
                  return (
                    <dl className="mt-5">
                      {fields.map((field) => (
                        <div key={field.label} className="flex justify-between gap-4 border-t border-[var(--cv-line)] py-[11px]">
                          <dt className="text-[var(--cv-muted)]">{field.label}</dt>
                          <dd className="m-0 break-words text-right">{field.value}</dd>
                        </div>
                      ))}
                      <div className="border-t border-[var(--cv-line)] py-[11px]">
                        <dt className="text-[var(--cv-muted)]">Notes</dt>
                        <dd className={`m-0 mt-1 whitespace-pre-wrap break-words ${selectedItem.notes ? '' : 'text-[var(--cv-faint)]'}`}>
                          {selectedItem.notes || (selectedItem.isOwned ? 'No notes yet' : 'Add a note for the hunt')}
                        </dd>
                      </div>
                      {altCount > 0 && (
                        <div className="flex justify-between gap-4 border-t border-[var(--cv-line)] py-[11px]">
                          <dt className="text-[var(--cv-muted)]">Other covers</dt>
                          <dd className="m-0">
                            <button type="button" onClick={() => setViewingAlternatives(selectedItem)} className="underline underline-offset-2 hover:text-[var(--cv-accent-text)]">
                              View {altCount}
                            </button>
                          </dd>
                        </div>
                      )}
                    </dl>
                  )
                })()}
                <ItemStories
                  itemId={selectedItem.id}
                  onFieldsChange={(customFields) => setItems((prev) => prev.map((i) => (i.id === selectedItem.id ? { ...i, customFields } : i)))}
                />
                <div className="mt-[18px] flex flex-wrap gap-2.5">
                  {selectedItem.isOwned ? (
                    <>
                      <button type="button" onClick={() => setEditingItem(selectedItem)} className={`${primaryBtn} flex-1`}>Edit details</button>
                      <button type="button" onClick={() => toggleItemOwned(selectedItem.id, selectedItem.isOwned)} className={`${ghostBtn} flex-1`}>Mark missing</button>
                    </>
                  ) : (
                    <>
                      <button type="button" onClick={() => toggleItemOwned(selectedItem.id, selectedItem.isOwned)} className={`${primaryBtn} flex-1`}>Mark as owned</button>
                      <button type="button" onClick={(e) => toggleWishlist(selectedItem.id, e)} className={`${ghostBtn} flex-1`}>
                        {selectedItem.isInWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
                      </button>
                    </>
                  )}
                </div>
                <div className="mt-4 flex justify-between gap-3 text-sm">
                  {!selectedItem.isOwned ? (
                    <button type="button" onClick={() => setEditingItem(selectedItem)} className="text-[var(--cv-muted)] underline-offset-2 hover:text-[var(--cv-ink)] hover:underline">Edit details</button>
                  ) : <span />}
                  <button type="button" onClick={() => deleteItem(selectedItem.id)} className="text-[var(--cv-muted)] underline-offset-2 hover:text-[#E5484D] hover:underline">Delete item</button>
                </div>
              </section>
            </>
          )}
          </div>
          {items.some((i) => (i.image ?? '').includes('comicvine')) && (
            <p className="mt-10 text-sm text-[var(--cv-muted)]">
              Some covers are shown from{' '}
              <a href="https://comicvine.gamespot.com" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[var(--cv-ink)]">
                Comic Vine
              </a>
              . © Egmont Ehapa Media.
            </p>
          )}
        </div>
      </div>
      <CollectionSyncDialog
        open={showSyncDialog}
        onOpenChange={setShowSyncDialog}
        isCustomized={updateStatus?.isCustomized || false}
        onConfirm={handleSyncConfirm}
        loading={syncing}
      />
      <AddItemDialog
        open={showAddItemDialog}
        onOpenChange={setShowAddItemDialog}
        collectionId={collectionId}
        collectionTemplate={collection?.template}
        customFieldDefinitions={collection?.customFieldDefinitions}
        onSuccess={handleItemAdded}
      />
      <BulkImportDialog
        open={showBulkImport}
        onOpenChange={setShowBulkImport}
        collectionId={collectionId}
        collectionTemplate={collection?.template}
        customFieldDefinitions={collection?.customFieldDefinitions}
        onSuccess={(count) => {
          // Invalidate cache - items were added
          CollectionCache.invalidateCollection(collectionId)
          // Refresh items after bulk import
          fetchItems()
          fetchCollection()
          // Show success toast
          if (count && count > 0) {
            toast.success(`Successfully added ${count} item${count > 1 ? 's' : ''}!`)
          } else {
            toast.success('Items imported successfully!')
          }
        }}
      />
      <EditItemDialog
        open={editingItem !== null}
        onOpenChange={(open) => !open && setEditingItem(null)}
        item={editingItem}
        collectionTemplate={collection?.template}
        customFieldDefinitions={(collection as any)?.customFieldDefinitions}
        onSave={saveItem}
      />
      {viewingAlternatives && (
        <AlternativeCoversView
          mainImage={viewingAlternatives.image}
          alternativeImages={(() => {
            try {
              return viewingAlternatives.alternativeImages 
                ? JSON.parse(viewingAlternatives.alternativeImages) 
                : []
            } catch {
              return []
            }
          })()}
          onSelectImage={async (imageUrl) => {
            // Set the selected image as the main image
            try {
              const altImages = viewingAlternatives.alternativeImages 
                ? JSON.parse(viewingAlternatives.alternativeImages) 
                : []
              const newAltImages = altImages.filter((img: string) => img !== imageUrl)
              if (viewingAlternatives.image) {
                newAltImages.push(viewingAlternatives.image)
              }

              const altCustomFields = viewingAlternatives.customFields 
                ? (typeof viewingAlternatives.customFields === 'string' 
                    ? JSON.parse(viewingAlternatives.customFields) 
                    : viewingAlternatives.customFields)
                : {}
              
              await saveItem(viewingAlternatives.id, {
                name: viewingAlternatives.name,
                number: viewingAlternatives.number,
                notes: viewingAlternatives.notes,
                image: imageUrl,
                wear: viewingAlternatives.wear,
                personalRating: viewingAlternatives.personalRating,
                logDate: viewingAlternatives.logDate,
                customFields: altCustomFields,
              })

              // Update alternative images
              const res = await fetch(`/api/items/${viewingAlternatives.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  alternativeImages: newAltImages,
                }),
              })

              if (res.ok) {
                // Invalidate cache - alternative images changed
                CollectionCache.invalidateCollection(collectionId)
                // Refresh items after switching cover
                fetchItems()
              }
            } catch (error) {
              console.error('Error switching cover:', error)
            }
          }}
          onClose={() => setViewingAlternatives(null)}
        />
      )}
      {collection && (
        <EditCollectionDialog
          open={showEditCollection}
          onOpenChange={setShowEditCollection}
          collection={{
            id: collection.id,
            name: collection.name,
            description: collection.description,
            category: collection.category,
            coverImage: collection.coverImage || null,
            coverImageAspectRatio: collection.coverImageAspectRatio || null,
            tags: collection.tags || '[]',
          }}
          onSuccess={() => {
            // Invalidate cache - collection metadata changed
            CollectionCache.invalidateCollection(collectionId)
            setShowEditCollection(false)
            fetchCollection()
          }}
        />
      )}
      <MissingImagesDialog
        open={showMissingImagesDialog}
        onOpenChange={setShowMissingImagesDialog}
        collectionId={collectionId}
        onImagesFilled={() => {
          // Refresh items to show newly filled images
          fetchItems()
        }}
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
    </>
  )
}

