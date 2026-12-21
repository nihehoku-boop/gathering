'use client'

import { useI18n } from '@/lib/i18n/client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Check, Eye, ListChecks, Plus } from 'lucide-react'
import { parseTags } from '@/lib/tags'
import TagSelector from '@/components/TagSelector'
import AlertDialog from './ui/alert-dialog'
import { useAlert } from '@/hooks/useAlert'
import AddCollectionPreviewDialog from './AddCollectionPreviewDialog'
import { CatalogCard, CategoryChips, SortSelect } from './catalog/CatalogCard'
import { EmptyState, SearchField, TileSkeletons, btn } from './ui/controls'
import { useDebounce } from '@/hooks/useDebounce'

interface RecommendedCollection {
  id: string
  name: string
  description: string | null
  category: string | null
  coverImage: string | null
  coverImageFit?: string | null
  tags: string
  itemCount: number
  previewImages: string[]
  createdAt?: string
}

type SortOption = 'newest' | 'oldest' | 'mostItems' | 'leastItems' | 'alphabetical'

const SORTS = [
  { value: 'newest', label: 'sortNew' },
  { value: 'alphabetical', label: 'sortName' },
  { value: 'mostItems', label: 'sortMost' },
  { value: 'leastItems', label: 'sortFewest' },
  { value: 'oldest', label: 'sortOld' },
] as const satisfies ReadonlyArray<{ value: SortOption; label: string }>

export default function RecommendedCollectionsList() {
  const Tm = useI18n().messages.misc
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [collections, setCollections] = useState<RecommendedCollection[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [searchInput, setSearchInput] = useState(() => searchParams.get('q') ?? '')
  const [category, setCategory] = useState(() => searchParams.get('category') ?? '')
  const [sortBy, setSortBy] = useState<SortOption>(() => {
    const s = searchParams.get('sort') as SortOption | null
    return s && SORTS.some((o) => o.value === s) ? s : 'newest'
  })
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [owned, setOwned] = useState<Map<string, string>>(new Map()) // recommended id -> own collection id
  const [previewId, setPreviewId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const { alertDialog, showAlert, closeAlert } = useAlert()
  const searchQuery = useDebounce(searchInput, 300)

  // Keep filters in the address so they can be shared and survive back/forward.
  // Only write when something changed, and keep any other parameters.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const set = (key: string, value: string) => (value ? params.set(key, value) : params.delete(key))
    set('q', searchQuery.trim())
    set('category', category)
    set('sort', sortBy !== 'newest' ? sortBy : '')
    const qs = params.toString()
    if (qs === window.location.search.replace(/^\?/, '')) return
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }, [searchQuery, category, sortBy, pathname, router])

  const fetchCollections = useCallback(async () => {
    try {
      const res = await fetch('/api/recommended-collections?summary=1&t=' + Date.now(), { cache: 'no-store' })
      if (!res.ok) throw new Error()
      setCollections(await res.json())
      setFailed(false)
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  // Which lists are already in the user's account
  const fetchOwned = useCallback(async () => {
    try {
      const res = await fetch('/api/collections', { cache: 'no-store' })
      if (!res.ok) return
      const mine: Array<{ id: string; recommendedCollectionId: string | null }> = await res.json()
      setOwned(new Map(mine.filter((c) => c.recommendedCollectionId).map((c) => [c.recommendedCollectionId as string, c.id])))
    } catch {}
  }, [])

  useEffect(() => {
    fetchCollections()
    fetchOwned()
    const onUpdate = () => fetchCollections()
    window.addEventListener('recommendedCollectionsUpdated', onUpdate)
    return () => window.removeEventListener('recommendedCollectionsUpdated', onUpdate)
  }, [fetchCollections, fetchOwned])

  const categories = useMemo(() => {
    const counts = new Map<string, number>()
    collections.forEach((c) => {
      if (c.category) counts.set(c.category, (counts.get(c.category) || 0) + 1)
    })
    return Array.from(counts, ([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  }, [collections])

  const visible = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = collections.filter((c) => {
      if (q && ![c.name, c.description, c.category].join(' ').toLowerCase().includes(q)) return false
      if (category && c.category?.toLowerCase() !== category.toLowerCase()) return false
      if (selectedTags.length) {
        const tags = parseTags(c.tags || '[]')
        if (!selectedTags.every((t) => tags.includes(t))) return false
      }
      return true
    })
    const time = (s?: string) => new Date(s || 0).getTime()
    list.sort((a, b) => {
      switch (sortBy) {
        case 'oldest':
          return time(a.createdAt) - time(b.createdAt)
        case 'mostItems':
          return b.itemCount - a.itemCount
        case 'leastItems':
          return a.itemCount - b.itemCount
        case 'alphabetical':
          return a.name.localeCompare(b.name)
        default:
          return time(b.createdAt) - time(a.createdAt)
      }
    })
    return list
  }, [collections, searchQuery, category, selectedTags, sortBy])

  const confirmAdd = async () => {
    if (!previewId) return
    setAdding(true)
    try {
      const res = await fetch(`/api/recommended-collections/${previewId}/add-to-account`, { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error)
      setOwned((prev) => new Map(prev).set(previewId, data.id))
      setPreviewId(null)
      window.dispatchEvent(new CustomEvent('collectionsUpdated'))
      showAlert({
        title: Tm.added,
        message: Tm.addedBody.replace('{name}', data.name),
        type: 'success',
        confirmText: Tm.openIt,
        showCancel: true,
        cancelText: Tm.keepBrowsing,
        onConfirm: () => router.push(`/collections/${data.id}`),
      })
    } catch (error) {
      showAlert({ title: Tm.notAdded, message: (error as Error)?.message || Tm.notAddedBody, type: 'error' })
    } finally {
      setAdding(false)
    }
  }

  const clearFilters = () => {
    setSearchInput('')
    setCategory('')
    setSelectedTags([])
  }

  return (
    <div>
      <CategoryChips categories={categories} value={category} onChange={setCategory} />

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <SearchField value={searchInput} onChange={setSearchInput} placeholder={Tm.searchLists} label={Tm.searchListsLabel} className="w-full sm:w-[320px]" />
        <div className="ml-auto flex items-center gap-2">
          <TagSelector selectedTags={selectedTags} onChange={setSelectedTags} label={Tm.tags} allowCustom={false} compact />
          <SortSelect value={sortBy} onChange={setSortBy} options={SORTS.map((o) => ({ value: o.value, label: Tm[o.label] }))} />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-busy="true">
          <TileSkeletons count={8} className="h-[360px] rounded-3xl" />
        </div>
      ) : failed ? (
        <EmptyState
          title={Tm.listsFailed}
          actions={
            <button type="button" className={btn.ghost} onClick={() => { setLoading(true); fetchCollections() }}>
              {Tm.retry}
            </button>
          }
        >
          {Tm.checkConnection}
        </EmptyState>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<ListChecks className="h-6 w-6" />}
          title={collections.length === 0 ? Tm.noLists : Tm.noListMatch}
          actions={
            collections.length > 0 && (
              <button type="button" className={btn.ghost} onClick={clearFilters}>
                {Tm.clearFilters}
              </button>
            )
          }
        >
          {collections.length === 0 ? Tm.listsSoon : Tm.tryAnother}
        </EmptyState>
      ) : (
        <>
          <p className="mb-4 text-sm text-[var(--text-muted)]">
            {visible.length === collections.length ? Tm.listsN.replace('{n}', String(collections.length)) : Tm.listsOf.replace('{v}', String(visible.length)).replace('{n}', String(collections.length))}
          </p>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {visible.map((c) => {
              const mine = owned.get(c.id)
              return (
                <CatalogCard
                  key={c.id}
                  name={c.name}
                  description={c.description}
                  category={c.category}
                  coverImage={c.coverImage}
                  coverImageFit={c.coverImageFit}
                  previewImages={c.previewImages}
                  tags={c.tags}
                  itemCount={c.itemCount}
                  onOpen={() => setPreviewId(c.id)}
                  onTagClick={(tag) => setSelectedTags([tag])}
                  badge={
                    mine && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-color)] px-2.5 py-1 text-xs font-bold text-[var(--accent-ink)]">
                        <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        {Tm.inYours}
                      </span>
                    )
                  }
                  footer={
                    mine ? (
                      <>
                        <Link href={`/collections/${mine}`} className={btn.ghost}>
                          {Tm.openYours}
                        </Link>
                        <button type="button" className={btn.icon} onClick={() => setPreviewId(c.id)} aria-label={Tm.previewName.replace('{name}', c.name)} title={Tm.preview}>
                          <Eye className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <button type="button" className={btn.primary} onClick={() => setPreviewId(c.id)}>
                        <Plus className="h-4 w-4" />
                        {Tm.previewAdd}
                      </button>
                    )
                  }
                />
              )
            })}
          </div>
        </>
      )}

      <AddCollectionPreviewDialog
        open={previewId !== null}
        onOpenChange={(open) => !open && !adding && setPreviewId(null)}
        collectionId={previewId || ''}
        collectionType="recommended"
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
