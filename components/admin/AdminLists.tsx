'use client'

import { useEffect, useMemo, useState } from 'react'
import { Download, Edit, Eye, EyeOff, List, Loader2, Plus, Trash2, Repeat } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAlert } from '@/hooks/useAlert'
import AlertDialog from '@/components/ui/alert-dialog'
import CreateRecommendedCollectionDialog from '@/components/CreateRecommendedCollectionDialog'
import EditRecommendedCollectionDialog from '@/components/EditRecommendedCollectionDialog'
import RecommendedCollectionItemsManager from '@/components/RecommendedCollectionItemsManager'
import BulkImportDialog from '@/components/BulkImportDialog'
import ConvertCollectionToRecommendedDialog from '@/components/ConvertCollectionToRecommendedDialog'
import { AdminToolbar, formatDate } from './AdminControls'

interface AdminList {
  id: string
  name: string
  description: string | null
  category: string | null
  template: string | null
  customFieldDefinitions: string | null
  coverImage: string | null
  coverImageFit: string | null
  tags: string
  isPublic: boolean
  sourceKey: string | null
  inducksCode: string | null
  createdAt: string
  updatedAt: string
  itemCount: number
  userCount: number
}

type Sort = 'name' | 'users' | 'items' | 'updated' | 'newest'
type Filter = 'all' | 'public' | 'hidden' | 'imported' | 'manual' | 'empty'

const SORTERS: Record<Sort, (a: AdminList, b: AdminList) => number> = {
  name: (a, b) => a.name.localeCompare(b.name, 'de'),
  users: (a, b) => b.userCount - a.userCount,
  items: (a, b) => b.itemCount - a.itemCount,
  updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
}
const FILTERS: Record<Filter, (l: AdminList) => boolean> = {
  all: () => true,
  public: (l) => l.isPublic,
  hidden: (l) => !l.isPublic,
  imported: (l) => Boolean(l.sourceKey || l.inducksCode),
  manual: (l) => !l.sourceKey && !l.inducksCode,
  empty: (l) => l.itemCount === 0,
}

/** Ready-made lists as a table that can be searched, filtered and sorted */
export default function AdminLists() {
  const [lists, setLists] = useState<AdminList[] | null>(null)
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<Sort>('users')
  const [filter, setFilter] = useState<Filter>('all')
  const [creating, setCreating] = useState(false)
  const [converting, setConverting] = useState(false)
  const [editing, setEditing] = useState<AdminList | null>(null)
  const [managing, setManaging] = useState<string | null>(null)
  const [adding, setAdding] = useState<AdminList | null>(null)
  const [ltbStatus, setLtbStatus] = useState<string | null>(null)
  const { alertDialog, showAlert, showConfirm, closeAlert } = useAlert()

  const load = async () => {
    const res = await fetch('/api/admin/lists', { cache: 'no-store' })
    if (res.ok) setLists(await res.json())
    else setLists([])
  }
  useEffect(() => {
    load()
    const refresh = () => load()
    window.addEventListener('recommendedCollectionsUpdated', refresh)
    return () => window.removeEventListener('recommendedCollectionsUpdated', refresh)
  }, [])

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (lists ?? [])
      .filter(FILTERS[filter])
      .filter((l) => !q || l.name.toLowerCase().includes(q) || (l.inducksCode ?? '').toLowerCase().includes(q))
      .sort(SORTERS[sort])
  }, [lists, search, sort, filter])

  const changed = () => {
    load()
    window.dispatchEvent(new CustomEvent('recommendedCollectionsUpdated'))
  }

  const toggleVisibility = async (list: AdminList) => {
    setLists((prev) => prev && prev.map((l) => (l.id === list.id ? { ...l, isPublic: !l.isPublic } : l)))
    const res = await fetch(`/api/recommended-collections/${list.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPublic: !list.isPublic }),
    })
    if (!res.ok) showAlert({ title: 'Fehler', message: 'Sichtbarkeit konnte nicht geändert werden.', type: 'error' })
    changed()
  }

  const remove = async (list: AdminList) => {
    const ok = await showConfirm({
      title: `„${list.name}“ löschen?`,
      message:
        `Die Liste mit ${list.itemCount} Heften wird endgültig gelöscht.` +
        (list.userCount
          ? ` ${list.userCount} Nutzer haben eine Sammlung daraus. Ihre Sammlungen bleiben erhalten, bekommen aber keine neuen Bände mehr.`
          : ''),
      type: 'warning',
      confirmText: 'Löschen',
      cancelText: 'Abbrechen',
    })
    if (!ok) return
    const res = await fetch(`/api/recommended-collections/${list.id}`, { method: 'DELETE' })
    if (!res.ok) showAlert({ title: 'Fehler', message: 'Die Liste konnte nicht gelöscht werden.', type: 'error' })
    changed()
  }

  const checkLtb = async () => {
    // Runs in rounds of 40 volumes until the publisher has nothing new
    let total = 0
    const created: string[] = []
    try {
      for (let round = 1; round <= 40; round++) {
        setLtbStatus(`Prüfe … ${total} neu`)
        const res = await fetch('/api/admin/ltb-import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ full: true }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Import fehlgeschlagen')
        total += data.added
        created.push(...data.created)
        if (!data.more) break
      }
      showAlert({
        title: 'LTB-Listen sind aktuell',
        message: `${total} Bände hinzugefügt${created.length ? `, neue Listen: ${created.join(', ')}` : ''}. Sammlungen aus diesen Listen haben die neuen Bände ebenfalls bekommen.`,
        type: 'success',
      })
      if (total) changed()
    } catch (error) {
      showAlert({ title: 'Fehler', message: error instanceof Error ? error.message : 'Import fehlgeschlagen', type: 'error' })
    } finally {
      setLtbStatus(null)
    }
  }

  if (managing) {
    return <RecommendedCollectionItemsManager collectionId={managing} onBack={() => setManaging(null)} onUpdate={load} />
  }

  const publicCount = (lists ?? []).filter((l) => l.isPublic).length
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--text-primary)]">Fertige Listen</h2>
          {lists && (
            <p className="text-sm text-[var(--text-secondary)]">
              {lists.length} Listen, davon {publicCount} öffentlich
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={checkLtb} disabled={ltbStatus !== null}>
            <Download className="mr-2 h-4 w-4" />
            {ltbStatus ?? 'LTB-Neuheiten prüfen'}
          </Button>
          <Button variant="outline" onClick={() => setConverting(true)} title="Eine Nutzer- oder Community-Sammlung als fertige Liste übernehmen">
            <Repeat className="mr-2 h-4 w-4" />
            Sammlung übernehmen
          </Button>
          <Button onClick={() => setCreating(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Neue Liste
          </Button>
        </div>
      </div>

      <AdminToolbar
        search={search}
        onSearch={setSearch}
        placeholder="Name oder Inducks-Code suchen"
        selects={[
          {
            label: 'Zeigen',
            value: filter,
            onChange: (v) => setFilter(v as Filter),
            options: [
              ['all', 'Alle'],
              ['public', 'Öffentlich'],
              ['hidden', 'Versteckt'],
              ['imported', 'Automatisch gepflegt'],
              ['manual', 'Von Hand angelegt'],
              ['empty', 'Ohne Hefte'],
            ],
          },
          {
            label: 'Sortieren',
            value: sort,
            onChange: (v) => setSort(v as Sort),
            options: [
              ['users', 'Meiste Nutzer'],
              ['items', 'Meiste Hefte'],
              ['name', 'Name A–Z'],
              ['updated', 'Zuletzt geändert'],
              ['newest', 'Neueste zuerst'],
            ],
          },
        ]}
      />

      {!lists ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-text)]" />
        </div>
      ) : shown.length === 0 ? (
        <p className="py-10 text-center text-[var(--text-secondary)]">Keine Listen gefunden.</p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[var(--border-color)]">
          <div className="hidden grid-cols-[minmax(0,1fr)_5rem_5rem_6.5rem_11rem] gap-3 border-b border-[var(--border-color)] bg-[var(--bg-secondary)] px-3 py-2 text-xs font-medium uppercase tracking-wide text-[var(--text-secondary)] md:grid">
            <span>Liste</span>
            <span className="text-right">Hefte</span>
            <span className="text-right">Nutzer</span>
            <span>Geändert</span>
            <span className="text-right">Aktionen</span>
          </div>
          <ul className="divide-y divide-[var(--border-color)]">
            {shown.map((l) => (
              <li
                key={l.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 md:grid-cols-[minmax(0,1fr)_5rem_5rem_6.5rem_11rem]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="h-12 w-9 shrink-0 overflow-hidden rounded bg-[var(--bg-tertiary)]">
                    {l.coverImage && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={l.coverImage} alt="" loading="lazy" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className={`truncate font-medium ${l.isPublic ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>
                      {l.name}
                    </p>
                    <p className="truncate text-xs text-[var(--text-secondary)]">
                      {!l.isPublic && <span className="mr-1.5 rounded bg-[var(--bg-tertiary)] px-1.5 py-0.5">versteckt</span>}
                      {l.inducksCode ?? l.sourceKey ?? 'von Hand'}
                      <span className="md:hidden"> · {l.itemCount} Hefte · {l.userCount} Nutzer</span>
                    </p>
                  </div>
                </div>
                <span className="hidden text-right tabular-nums text-[var(--text-primary)] md:block">{l.itemCount}</span>
                <span className="hidden text-right tabular-nums text-[var(--text-primary)] md:block">{l.userCount}</span>
                <span className="hidden text-sm text-[var(--text-secondary)] md:block">{formatDate(l.updatedAt)}</span>
                <div className="flex justify-end gap-0.5">
                  <IconButton label={l.isPublic ? 'Verstecken' : 'Öffentlich machen'} onClick={() => toggleVisibility(l)}>
                    {l.isPublic ? <Eye className="h-4 w-4 text-[var(--accent-text)]" /> : <EyeOff className="h-4 w-4" />}
                  </IconButton>
                  <IconButton label="Hefte verwalten" onClick={() => setManaging(l.id)}>
                    <List className="h-4 w-4" />
                  </IconButton>
                  <IconButton label="Hefte hinzufügen" onClick={() => setAdding(l)}>
                    <Plus className="h-4 w-4" />
                  </IconButton>
                  <IconButton label="Bearbeiten" onClick={() => setEditing(l)}>
                    <Edit className="h-4 w-4" />
                  </IconButton>
                  <IconButton label="Löschen" onClick={() => remove(l)} danger>
                    <Trash2 className="h-4 w-4" />
                  </IconButton>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <CreateRecommendedCollectionDialog open={creating} onOpenChange={setCreating} onSuccess={changed} />
      <ConvertCollectionToRecommendedDialog open={converting} onOpenChange={setConverting} onSuccess={changed} />
      <EditRecommendedCollectionDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        collection={editing ? { ...editing, tags: editing.tags || '[]' } : null}
        onSuccess={changed}
      />
      {adding && (
        <BulkImportDialog
          open
          onOpenChange={(open) => !open && setAdding(null)}
          collectionId={adding.id}
          collectionTemplate={adding.template}
          customFieldDefinitions={adding.customFieldDefinitions}
          apiEndpoint={`/api/recommended-collections/${adding.id}/items`}
          isRecommendedCollection
          onSuccess={changed}
        />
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
    </div>
  )
}

function IconButton({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] smooth-transition hover:bg-[var(--bg-tertiary)] ${
        danger ? 'hover:text-[var(--danger-color,#ef4444)]' : 'hover:text-[var(--text-primary)]'
      }`}
    >
      {children}
    </button>
  )
}
