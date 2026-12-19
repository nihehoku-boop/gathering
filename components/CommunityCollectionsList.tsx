'use client'

import { useEffect, useState, useRef } from 'react'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Plus, BookOpen, Search, Edit, Trash2, User, Users, List, Filter as FilterIcon, X, ChevronDown, ChevronUp, Heart, CheckCircle2, Flag } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { parseTags, getTagColor, AVAILABLE_TAGS } from '@/lib/tags'
import ShareToCommunityDialog from './ShareToCommunityDialog'
import EditCommunityCollectionDialog from './EditCommunityCollectionDialog'
import ReportCollectionDialog from './ReportCollectionDialog'
import { getBadgeEmoji } from '@/lib/badges'
import AlertDialog from './ui/alert-dialog'
import { useAlert } from '@/hooks/useAlert'
import CollectionCardSkeleton from './CollectionCardSkeleton'
import CollectionCoverImage from './CollectionCoverImage'
import AddCollectionPreviewDialog from './AddCollectionPreviewDialog'
import CommunityCollectionItemsManager from './CommunityCollectionItemsManager'

interface CommunityItem {
  id: string
  name: string
  number: number | null
}

interface CommunityCollection {
  id: string
  name: string
  description: string | null
  category: string | null
  coverImage: string | null
  coverImageFit?: string | null
  tags: string
  items: CommunityItem[]
  _count?: { items: number; votes?: number }
  userId: string
  user: {
    id: string
    name: string | null
    email: string
    image: string | null
    badge: string | null
    isVerified: boolean
  }
  createdAt: string
  upvotes?: number
  score?: number
  userVote?: 'upvote' | null
}

type SortOption = 'newest' | 'oldest' | 'mostItems' | 'leastItems' | 'alphabetical' | 'popular'
const SORT_OPTIONS: SortOption[] = ['newest', 'oldest', 'mostItems', 'leastItems', 'alphabetical', 'popular']

interface CategoryWithCount {
  name: string
  count: number
}

export type CommunityListInitialData = {
  collections: CommunityCollection[]
  pagination: { page: number; limit: number; total: number; totalPages: number; hasMore: boolean }
}

export default function CommunityCollectionsList({
  initialData = null,
}: {
  initialData?: CommunityListInitialData | null
} = {}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { data: session } = useSession()
  const usedInitialDataRef = useRef(!!initialData)
  const [collections, setCollections] = useState<CommunityCollection[]>(() => initialData?.collections ?? [])
  const [filteredCollections, setFilteredCollections] = useState<CommunityCollection[]>(() => initialData?.collections ?? [])
  const [loading, setLoading] = useState(!initialData)
  const [loadingMore, setLoadingMore] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [hasMore, setHasMore] = useState(initialData?.pagination?.hasMore ?? true)
  const [totalCount, setTotalCount] = useState<number>(initialData?.pagination?.total ?? 0)
  const [addingCollection, setAddingCollection] = useState<string | null>(null)
  const [searchInput, setSearchInput] = useState('') // Immediate input value
  const [searchQuery, setSearchQuery] = useState('') // Debounced search query
  const [selectedCategory, setSelectedCategory] = useState<string>('')
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [sortBy, setSortBy] = useState<SortOption>('popular')
  const [votingCollectionId, setVotingCollectionId] = useState<string | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const [categoryChips, setCategoryChips] = useState<CategoryWithCount[]>([])
  const hasSyncedFromUrl = useRef(false)
  const { alertDialog, showAlert, showConfirm, closeAlert } = useAlert()
  const [showShareDialog, setShowShareDialog] = useState(false)
  const [editingCollection, setEditingCollection] = useState<CommunityCollection | null>(null)
  const [managingCollectionId, setManagingCollectionId] = useState<string | null>(null)
  const [reportingCollection, setReportingCollection] = useState<{ id: string; name: string } | null>(null)

  // Sync URL -> state (on load and when user uses back/forward)
  useEffect(() => {
    const q = searchParams.get('q') ?? ''
    const cat = searchParams.get('category') ?? ''
    const sort = searchParams.get('sort')
    setSearchInput(q)
    setSearchQuery(q)
    setSelectedCategory(cat)
    if (sort && SORT_OPTIONS.includes(sort as SortOption)) {
      setSortBy(sort as SortOption)
    }
    hasSyncedFromUrl.current = true
  }, [searchParams])

  // Sync state -> URL (shareable / bookmarkable filters)
  useEffect(() => {
    if (!hasSyncedFromUrl.current) return
    const params = new URLSearchParams()
    if (searchQuery.trim()) params.set('q', searchQuery.trim())
    if (selectedCategory) params.set('category', selectedCategory)
    if (sortBy && sortBy !== 'popular') params.set('sort', sortBy)
    const qs = params.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }, [searchQuery, selectedCategory, sortBy, pathname, router])

  // Fetch category counts for chips
  useEffect(() => {
    let cancelled = false
    fetch('/api/community-collections/categories', { cache: 'no-store' })
      .then((res) => res.ok ? res.json() : null)
      .then((data: { categories?: CategoryWithCount[] } | null) => {
        if (!cancelled && data?.categories) setCategoryChips(data.categories)
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput)
    }, 500) // Wait 500ms after user stops typing

    return () => clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    // Skip first fetch when we have server-provided initial data and filters are still default
    const useInitial = usedInitialDataRef.current && sortBy === 'popular' && !searchQuery && !selectedCategory && selectedTags.length === 0
    if (useInitial) {
      usedInitialDataRef.current = false
    } else {
      setCurrentPage(1)
      setCollections([])
      setHasMore(true)
      fetchCollections(1, false)
    }

    const handleUpdate = () => {
      setCurrentPage(1)
      setCollections([])
      setHasMore(true)
      fetchCollections(1, false)
    }
    window.addEventListener('communityCollectionsUpdated', handleUpdate)
    return () => window.removeEventListener('communityCollectionsUpdated', handleUpdate)
  }, [sortBy, searchQuery, selectedCategory, selectedTags])

  const handleVote = async (collectionId: string) => {
    if (!session) {
      showAlert({
        title: 'Sign In Required',
        message: 'Please sign in to vote on collections.',
        type: 'info',
      })
      return
    }

    setVotingCollectionId(collectionId)
    try {
      const res = await fetch(`/api/community-collections/${collectionId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voteType: 'upvote' }),
      })

      if (res.ok) {
        const data = await res.json()
        // Update the collection in state
        setCollections(prev => prev.map(c => 
          c.id === collectionId 
            ? { ...c, upvotes: data.upvotes, score: data.score, userVote: data.userVote }
            : c
        ))
        setFilteredCollections(prev => prev.map(c => 
          c.id === collectionId 
            ? { ...c, upvotes: data.upvotes, score: data.score, userVote: data.userVote }
            : c
        ))
        } else {
          const error = await res.json()
          showAlert({
            title: 'Error',
            message: error.error || 'Failed to vote',
            type: 'error',
          })
        }
      } catch (error) {
        console.error('Error voting:', error)
        showAlert({
          title: 'Error',
          message: 'Failed to vote',
          type: 'error',
        })
      } finally {
      setVotingCollectionId(null)
    }
  }

  // Since filtering is now done server-side, we just use the collections directly
  useEffect(() => {
    setFilteredCollections(collections)
  }, [collections])

  const toggleTag = (tag: string) => {
    setSelectedTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    )
  }

  const getUniqueCategories = () => {
    const categories = collections
      .map(c => c.category)
      .filter((cat): cat is string => cat !== null && cat !== '')
    return Array.from(new Set(categories)).sort()
  }

  const fetchCollections = async (page: number = 1, append: boolean = false) => {
    if (append) {
      setLoadingMore(true)
    } else {
      setLoading(true)
    }
    
    try {
      console.log(`[CommunityCollectionsList] Fetching collections page ${page}...`)
      const startTime = performance.now()
      
      // Build query parameters
      const params = new URLSearchParams({
        sortBy: sortBy,
        page: page.toString(),
        limit: '20',
      })
      
      // Add cache-busting parameter to ensure fresh data
      params.append('t', Date.now().toString())
      
      if (searchQuery.trim()) {
        params.append('search', searchQuery.trim())
      }
      
      if (selectedCategory) {
        params.append('category', selectedCategory)
      }
      
      if (selectedTags.length > 0) {
        params.append('tags', selectedTags.join(','))
      }
      
      const res = await fetch(`/api/community-collections?${params.toString()}`, {
        cache: 'no-store',
        headers: { 
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
        }
      })
      const endTime = performance.now()
      console.log(`[CommunityCollectionsList] Fetch completed in ${(endTime - startTime).toFixed(2)}ms`)
      if (res.ok) {
        const data = await res.json()
        if (append) {
          setCollections(prev => [...prev, ...data.collections])
        } else {
          setCollections(data.collections)
        }
        setHasMore(data.pagination.hasMore)
        setCurrentPage(page)
        setTotalCount(data.pagination.total || 0)
      }
    } catch (error) {
      console.error('Error fetching community collections:', error)
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }

  const loadMore = () => {
    if (!loadingMore && hasMore) {
      fetchCollections(currentPage + 1, true)
    }
  }

  const [showPreviewDialog, setShowPreviewDialog] = useState(false)
  const [previewCollectionId, setPreviewCollectionId] = useState<string | null>(null)

  const handleAddToAccount = async (collectionId: string) => {
    setPreviewCollectionId(collectionId)
    setShowPreviewDialog(true)
  }

  const confirmAddToAccount = async () => {
    if (!previewCollectionId) return
    setAddingCollection(previewCollectionId)
    try {
      const res = await fetch(`/api/community-collections/${previewCollectionId}/add-to-account`, {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
        },
      })

      if (res.ok) {
        const data = await res.json()
        const newlyUnlocked = data.newlyUnlockedAchievements || []
        
        // Dispatch event to update My Collections view
        window.dispatchEvent(new CustomEvent('collectionsUpdated'))
        
        const collectionName = data.name || 'Collection'
        if (newlyUnlocked.length > 0) {
          showAlert({
            title: 'Collection Added! 🎉',
            message: `${collectionName} added! You unlocked ${newlyUnlocked.length} achievement${newlyUnlocked.length > 1 ? 's' : ''}!`,
            type: 'success',
            onConfirm: () => {
              // Don't auto-redirect, let user stay or navigate manually
            },
            confirmText: 'OK',
            showCancel: false,
          })
        } else {
          showAlert({
            title: 'Success',
            message: `"${collectionName}" added to your account!`,
            type: 'success',
            onConfirm: () => {
              // Don't auto-redirect, let user stay or navigate manually
            },
            confirmText: 'OK',
            showCancel: false,
          })
        }
        // Close preview dialog
        setShowPreviewDialog(false)
        setPreviewCollectionId(null)
        
        // Dispatch event to notify CollectionsList to refresh (use setTimeout to ensure event is dispatched after dialog closes)
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('collectionsUpdated'))
        }, 100)
        
        // Refresh collections list
        fetchCollections(1, false)
      } else {
        const error = await res.json()
        showAlert({
          title: 'Error',
          message: error.error || 'Failed to add collection',
          type: 'error',
        })
      }
    } catch (error) {
      console.error('Error adding collection:', error)
      showAlert({
        title: 'Error',
        message: 'Failed to add collection',
        type: 'error',
      })
    } finally {
      setAddingCollection(null)
    }
  }

  const handleDelete = async (collectionId: string) => {
    const confirmed = await showConfirm({
      title: 'Delete Collection',
      message: 'Are you sure you want to delete this community collection? This action cannot be undone.',
      type: 'warning',
      confirmText: 'Delete',
      cancelText: 'Cancel',
    })

    if (!confirmed) return

    try {
      const res = await fetch(`/api/community-collections/${collectionId}`, {
        method: 'DELETE',
      })

      if (res.ok) {
        // Immediately remove from local state for instant feedback
        setCollections(prev => prev.filter(c => c.id !== collectionId))
        setFilteredCollections(prev => prev.filter(c => c.id !== collectionId))
        setTotalCount(prev => Math.max(0, prev - 1))
        
        // Dispatch event to notify other components to refresh
        window.dispatchEvent(new CustomEvent('communityCollectionsUpdated'))
        
        showAlert({
          title: 'Success',
          message: 'Collection deleted successfully.',
          type: 'success',
        })
        
        // Refresh from server in background to ensure consistency (non-blocking)
        setTimeout(() => {
          setCurrentPage(1)
          fetchCollections(1, false)
        }, 100)
      } else {
        const error = await res.json()
        showAlert({
          title: 'Error',
          message: error.error || 'Failed to delete collection',
          type: 'error',
        })
      }
    } catch (error) {
      console.error('Error deleting collection:', error)
      showAlert({
        title: 'Error',
        message: 'Failed to delete collection',
        type: 'error',
      })
    }
  }

  return (
    <div>
      <div className="mb-6 space-y-4">
        {/* Quick category chips */}
        {categoryChips.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('')}
              className={`px-3 py-1.5 rounded-full text-sm font-medium smooth-transition ${
                !selectedCategory
                  ? 'bg-[var(--accent-color)] text-[var(--accent-ink)]'
                  : 'bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-hover)] hover:border-[var(--accent-color)]'
              }`}
            >
              All
            </button>
            {categoryChips.map(({ name, count }) => {
              const isSelected = selectedCategory.toLowerCase() === name.toLowerCase()
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => setSelectedCategory(isSelected ? '' : name)}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium smooth-transition ${
                    isSelected
                      ? 'bg-[var(--accent-color)] text-[var(--accent-ink)]'
                      : 'bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-hover)] hover:border-[var(--accent-color)]'
                  }`}
                >
                  {name}
                  <span className={isSelected ? ' opacity-90' : ' text-[var(--text-secondary)]'}> ({count})</span>
                </button>
              )
            })}
          </div>
        )}
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--text-secondary)] z-10" />
            <Input
              type="text"
              placeholder="Search collections by name, description, category, or creator..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-10 pr-10 bg-[var(--bg-tertiary)] border-[var(--border-hover)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-color)] smooth-transition"
            />
            {searchInput && searchInput !== searchQuery && (
              <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                <span className="w-4 h-4 border-2 border-[var(--text-muted)] border-t-transparent rounded-full animate-spin"></span>
              </div>
            )}
            {searchInput && searchInput === searchQuery && loading && (
              <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                <span className="w-4 h-4 border-2 border-[var(--text-muted)] border-t-transparent rounded-full animate-spin"></span>
              </div>
            )}
          </div>
          <Button
            variant="outline"
            onClick={() => setShowFilters(!showFilters)}
            className={`border-[var(--border-hover)] text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] smooth-transition ${
              (selectedCategory || selectedTags.length > 0) ? 'border-[var(--accent-color)]' : ''
            }`}
          >
            <FilterIcon className="mr-2 h-4 w-4" />
            Filters
            {(selectedCategory || selectedTags.length > 0) && (
              <span className="ml-2 px-1.5 py-0.5 bg-[var(--accent-color)] text-[var(--accent-ink)] rounded-full text-xs">
                {[selectedCategory && '1', selectedTags.length > 0 && selectedTags.length].filter(Boolean).join('+')}
              </span>
            )}
          </Button>
          {session && (
            <Button
              onClick={() => setShowShareDialog(true)}
              className="accent-button text-white smooth-transition"
              size="sm"
            >
              <Users className="mr-2 h-4 w-4" />
              Add Collection
            </Button>
          )}
        </div>

        {showFilters && (
          <Card className="bg-[var(--bg-secondary)] border-[var(--border-color)] p-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">Filters</h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSelectedCategory('')
                    setSelectedTags([])
                  }}
                  className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Clear All
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Category Filter */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">Category</label>
                  <div className="relative">
                    <select
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      className="w-full bg-[var(--bg-tertiary)] border border-[var(--border-hover)] text-[var(--text-primary)] rounded-lg px-3 py-2 text-sm focus:border-[var(--accent-color)] focus:outline-none appearance-none"
                    >
                      <option value="">All Categories</option>
                      {getUniqueCategories().map(category => (
                        <option key={category} value={category}>{category}</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--text-secondary)] pointer-events-none" />
                  </div>
                </div>

                {/* Tag Filter */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">Tags</label>
                  <div className="flex flex-wrap gap-2">
                    {AVAILABLE_TAGS.map((tag) => {
                      const isSelected = selectedTags.includes(tag)
                      const colors = getTagColor(tag)
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleTag(tag)}
                          className={`px-2 py-1 rounded-full text-xs smooth-transition border ${
                            isSelected ? 'opacity-100' : 'opacity-60 hover:opacity-100'
                          }`}
                          style={{
                            backgroundColor: isSelected ? colors.bg : 'var(--bg-tertiary)',
                            color: isSelected ? colors.text : 'var(--text-primary)',
                            borderColor: isSelected ? colors.border : 'var(--border-hover)',
                          }}
                        >
                          {tag}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Sort Filter */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">Sort By</label>
                  <div className="relative">
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as any)}
                      className="w-full bg-[var(--bg-tertiary)] border border-[var(--border-hover)] text-[var(--text-primary)] rounded-lg px-3 py-2 text-sm focus:border-[var(--accent-color)] focus:outline-none appearance-none"
                    >
                      <option value="newest">Newest First</option>
                      <option value="oldest">Oldest First</option>
                      <option value="popular">Most Popular</option>
                      <option value="mostItems">Most Items</option>
                      <option value="leastItems">Least Items</option>
                      <option value="alphabetical">Alphabetical</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[var(--text-secondary)] pointer-events-none" />
                  </div>
                </div>
              </div>

              {(selectedCategory || selectedTags.length > 0) && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-color)]">
                  {selectedCategory && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 bg-[var(--bg-tertiary)] text-[var(--text-primary)] rounded-full text-xs">
                      Category: {selectedCategory}
                      <button
                        onClick={() => setSelectedCategory('')}
                        className="hover:text-[var(--accent-text)]"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  )}
                  {selectedTags.map(tag => {
                    const colors = getTagColor(tag)
                    return (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs border"
                        style={{
                          backgroundColor: colors.bg,
                          color: colors.text,
                          borderColor: colors.border,
                        }}
                      >
                        {tag}
                        <button
                          onClick={() => toggleTag(tag)}
                          className="hover:opacity-70"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    )
                  })}
                </div>
              )}
            </div>
          </Card>
        )}

        <p className="text-sm text-[var(--text-secondary)]">
          {filteredCollections.length} out of {totalCount} community collection{totalCount !== 1 ? 's' : ''}
          {(searchQuery || selectedCategory || selectedTags.length > 0) && ' (filtered)'}
          {hasMore && ` - more available, click "Load More" to see more`}
        </p>
      </div>

      {loading && collections.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <CollectionCardSkeleton key={i} />
          ))}
        </div>
      ) : collections.length === 0 ? (
        <Card className="bg-[var(--bg-secondary)] border-[var(--border-color)]">
          <CardContent className="py-12 text-center">
            <BookOpen className="mx-auto h-12 w-12 text-[var(--border-hover)] mb-4" />
            <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2">
              No community collections available
            </h3>
            <p className="text-[var(--text-secondary)]">
              {session ? 'Be the first to create a community collection!' : 'Check back later for community collections!'}
            </p>
          </CardContent>
        </Card>
      ) : loading && filteredCollections.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <CollectionCardSkeleton key={i} />
          ))}
        </div>
      ) : filteredCollections.length === 0 ? (
        <Card className="bg-[var(--bg-secondary)] border-[var(--border-color)]">
          <CardContent className="py-12 text-center">
            <Search className="mx-auto h-12 w-12 text-[var(--border-hover)] mb-4" />
            <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2">
              No collections found
            </h3>
            <p className="text-[var(--text-secondary)]">
              Try adjusting your search query
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCollections.map((collection, index) => {
            const isOwner = session?.user?.id === collection.userId

            return (
              <Card 
                key={collection.id} 
                className="bg-[var(--bg-secondary)] border-[var(--border-color)] hover:border-[var(--border-hover)] hover-lift cursor-pointer overflow-hidden smooth-transition group relative flex flex-col h-full animate-fade-up"
                style={{
                  animationDelay: `${index * 50}ms`,
                }}
              >
                {collection.coverImage && (
                  <div className="flex-shrink-0">
                    <CollectionCoverImage
                      src={collection.coverImage}
                      alt={collection.name}
                      coverImageFit={collection.coverImageFit}
                      imageClassName="group-hover:scale-105 smooth-transition"
                      unoptimized={
                        collection.coverImage.startsWith('/ltbcover/') ||
                        collection.coverImage.includes('localhost') ||
                        collection.coverImage.includes('tcgdx') ||
                        collection.coverImage.includes('tcgdex') ||
                        collection.coverImage.toLowerCase().includes('ygoprodeck') ||
                        collection.coverImage.toLowerCase().includes('images.ygoprodeck.com')
                      }
                    />
                  </div>
                )}
                <CardHeader className="flex-shrink-0">
                  <CardTitle className="text-xl text-[var(--text-primary)]">{collection.name}</CardTitle>
                  <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)] mb-2">
                    <User className="h-3 w-3" />
                    <span className="flex items-center gap-1">
                      {collection.user.badge && (
                        <span className="text-sm">{getBadgeEmoji(collection.user.badge) || collection.user.badge}</span>
                      )}
                      {collection.user.name || collection.user.email}
                      {collection.user.isVerified && (
                        <span title="Verified account">
                          <CheckCircle2 className="h-3 w-3 text-[var(--info-color)] flex-shrink-0" />
                        </span>
                      )}
                    </span>
                  </div>
                  {collection.category && (
                    <div className="mt-1">
                      <span className="text-xs text-[var(--text-secondary)] bg-[var(--bg-tertiary)] px-2 py-1 rounded-full inline-block" title={collection.category}>
                        {collection.category}
                      </span>
                    </div>
                  )}
                  {(() => {
                    const allTags = parseTags(collection.tags || '[]')
                    const visibleTags = allTags.slice(0, 3)
                    const remainingCount = allTags.length - 3
                    
                    return allTags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {visibleTags.map((tag) => {
                          const colors = getTagColor(tag)
                          return (
                            <span
                              key={tag}
                              className="inline-flex items-center px-2 py-0.5 text-xs rounded-full border"
                              style={{
                                backgroundColor: colors.bg,
                                color: colors.text,
                                borderColor: colors.border,
                              }}
                            >
                              {tag}
                            </span>
                          )
                        })}
                        {remainingCount > 0 && (
                          <span 
                            className="text-xs text-[var(--text-secondary)] bg-[var(--bg-tertiary)] px-2 py-0.5 rounded-full border border-[var(--border-color)]" 
                            title={`${allTags.slice(3).join(', ')}`}
                          >
                            +{remainingCount} more
                          </span>
                        )}
                      </div>
                    )
                  })()}
                  {collection.description && (
                    <CardDescription className="mt-2 text-[var(--text-secondary)] line-clamp-3">
                      {collection.description}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="flex-1 flex flex-col justify-end">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-[var(--text-secondary)]">
                        {(collection._count?.items ?? collection.items?.length ?? 0)} items included
                      </p>
                      {/* Voting UI - Upvote only */}
                      <div className="flex items-center gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleVote(collection.id)
                          }}
                          disabled={votingCollectionId === collection.id || !session}
                          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg smooth-transition border ${
                            collection.userVote === 'upvote'
                              ? 'bg-[var(--accent-color)] text-[var(--accent-ink)] border-[var(--accent-color)]'
                              : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)] border-[var(--border-hover)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                          } disabled:opacity-50 disabled:cursor-not-allowed`}
                          title="Upvote"
                        >
                          <Heart className={`h-4 w-4 ${collection.userVote === 'upvote' ? 'fill-current' : ''}`} />
                          <span className="text-sm font-medium">
                            {collection.upvotes !== undefined ? collection.upvotes : 0}
                          </span>
                        </button>
                      </div>
                    </div>
                    <div className="flex justify-between items-center gap-2">
                      {!isOwner && session && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            setReportingCollection({ id: collection.id, name: collection.name })
                          }}
                          className="text-[var(--text-secondary)] hover:text-orange-500 hover:bg-orange-500/10"
                          title="Report this collection"
                        >
                          <Flag className="h-4 w-4" />
                        </Button>
                      )}
                      <div className="flex gap-2 ml-auto">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            setManagingCollectionId(collection.id)
                          }}
                          className="border-[var(--border-hover)] text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] smooth-transition"
                          title="View items"
                        >
                          <List className="h-4 w-4" />
                        </Button>
                        {isOwner && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation()
                                setEditingCollection(collection)
                              }}
                              className="border-[var(--border-hover)] text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] smooth-transition"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDelete(collection.id)
                              }}
                              className="border-[var(--danger-color)] text-[var(--danger-color)] hover:bg-[#E5484D]/10 smooth-transition"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                        {session && (
                          <Button
                            onClick={(e) => {
                              e.stopPropagation()
                              handleAddToAccount(collection.id)
                            }}
                            disabled={addingCollection === collection.id}
                            className="accent-button text-white smooth-transition"
                            size="sm"
                          >
                            {addingCollection === collection.id ? (
                              'Adding...'
                            ) : (
                              <>
                                <Plus className="mr-2 h-4 w-4" />
                                Add to My Collections
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Load More Button */}
      {!loading && hasMore && filteredCollections.length > 0 && (
        <div className="flex justify-center mt-8">
          <Button
            onClick={loadMore}
            disabled={loadingMore}
            className="accent-button text-white smooth-transition"
            size="lg"
          >
            {loadingMore ? (
              <>
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></span>
                Loading...
              </>
            ) : (
              'Load More'
            )}
          </Button>
        </div>
      )}

      <ShareToCommunityDialog
        open={showShareDialog}
        onOpenChange={setShowShareDialog}
        onSuccess={() => {
          setCurrentPage(1)
          setCollections([])
          setHasMore(true)
          fetchCollections(1, false)
        }}
      />
      <EditCommunityCollectionDialog
        open={editingCollection !== null}
        onOpenChange={(open) => !open && setEditingCollection(null)}
        collection={editingCollection}
        onSuccess={() => {
          setCurrentPage(1)
          setCollections([])
          setHasMore(true)
          fetchCollections(1, false)
        }}
      />
      <ReportCollectionDialog
        open={reportingCollection !== null}
        onOpenChange={(open) => !open && setReportingCollection(null)}
        collectionId={reportingCollection?.id || ''}
        collectionName={reportingCollection?.name || ''}
        onReported={() => {
          // Optionally refresh or show a message
        }}
      />
      {managingCollectionId && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-auto">
          <div className="w-full max-w-6xl bg-[var(--bg-primary)] rounded-lg p-6 max-h-[95vh] overflow-auto">
            <CommunityCollectionItemsManager
              collectionId={managingCollectionId}
              onBack={() => setManagingCollectionId(null)}
              onUpdate={() => {
                // Refresh collections list
                setCurrentPage(1)
                setCollections([])
                setHasMore(true)
                fetchCollections(1, false)
              }}
            />
          </div>
        </div>
      )}
      <AddCollectionPreviewDialog
        open={showPreviewDialog}
        onOpenChange={setShowPreviewDialog}
        collectionId={previewCollectionId || ''}
        collectionType="community"
        onConfirm={confirmAddToAccount}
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

