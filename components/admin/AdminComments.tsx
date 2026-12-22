'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Check, EyeOff, Trash2 } from 'lucide-react'
import { formatDate } from './AdminControls'

type AdminComment = {
  id: string
  body: string
  status: 'visible' | 'held' | 'hidden'
  heldReason: string | null
  parentId: string | null
  createdAt: string
  editedAt: string | null
  author: { id: string; name: string | null; email: string }
  post: { title: string; slug: string }
  reports: { reason: string | null; createdAt: string }[]
}

const STATUS: Record<AdminComment['status'], string> = { visible: 'Sichtbar', held: 'Wartet auf Freigabe', hidden: 'Ausgeblendet' }

/** Admin tab: comments the filter held back or readers reported, and all recent ones */
export default function AdminComments() {
  const [filter, setFilter] = useState<'review' | 'all'>('review')
  const [comments, setComments] = useState<AdminComment[] | null>(null)
  const [waiting, setWaiting] = useState(0)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/comments?filter=${filter}`, { cache: 'no-store' })
    if (!res.ok) return setComments([])
    const json = (await res.json()) as { comments: AdminComment[]; waiting: number }
    setComments(json.comments)
    setWaiting(json.waiting)
  }, [filter])

  useEffect(() => {
    load()
  }, [load])

  const act = async (id: string, action: 'approve' | 'hide' | 'delete') => {
    if (action === 'delete' && !window.confirm('Kommentar mit allen Antworten endgültig löschen?')) return
    setBusy(id)
    await fetch(`/api/admin/comments/${id}`, action === 'delete' ? { method: 'DELETE' } : { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) })
    setBusy(null)
    await load()
  }

  const tab = (value: 'review' | 'all', label: string) => (
    <button
      type="button"
      onClick={() => setFilter(value)}
      aria-pressed={filter === value}
      className={`h-9 rounded-full px-4 text-sm font-medium ${filter === value ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]' : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
    >
      {label}
    </button>
  )

  const icon = 'inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-color)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] disabled:opacity-50'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {tab('review', `Zu prüfen${waiting ? ` (${waiting})` : ''}`)}
        {tab('all', 'Alle neuen')}
      </div>

      {comments === null ? (
        <p className="text-sm text-[var(--text-secondary)]">Lädt …</p>
      ) : comments.length === 0 ? (
        <p className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-6 text-center text-sm text-[var(--text-secondary)]">
          {filter === 'review' ? 'Nichts zu prüfen.' : 'Noch keine Kommentare.'}
        </p>
      ) : (
        <ul className="space-y-3">
          {comments.map((c) => (
            <li key={c.id} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                <span className={`rounded-full px-2 py-0.5 font-semibold ${c.status === 'held' ? 'bg-amber-500/20 text-amber-300' : c.status === 'hidden' ? 'bg-red-500/20 text-red-300' : 'bg-[var(--bg-tertiary)]'}`}>
                  {STATUS[c.status]}
                </span>
                {c.heldReason && <span>Filter: {c.heldReason}</span>}
                {c.reports.length > 0 && <span className="font-semibold text-red-300">{c.reports.length}× gemeldet</span>}
                <span>
                  {c.author.name || 'Ohne Namen'} ({c.author.email})
                </span>
                <span>{formatDate(c.createdAt)}</span>
                {c.parentId && <span>Antwort</span>}
              </div>
              <Link href={`/blog/${c.post.slug}#c-${c.id}`} className="mt-1 block text-xs text-[var(--accent-text,var(--text-secondary))] hover:underline">
                {c.post.title}
              </Link>
              <p className="mt-2 whitespace-pre-line break-words text-sm text-[var(--text-primary)]">{c.body}</p>
              {c.reports.some((r) => r.reason) && (
                <ul className="mt-2 space-y-0.5 text-xs text-[var(--text-secondary)]">
                  {c.reports.filter((r) => r.reason).map((r, i) => (
                    <li key={i}>Meldung: „{r.reason}“</li>
                  ))}
                </ul>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {(c.status !== 'visible' || c.reports.length > 0) && (
                  <button type="button" className={icon} disabled={busy === c.id} onClick={() => act(c.id, 'approve')}>
                    <Check className="h-3.5 w-3.5" /> {c.status === 'visible' ? 'In Ordnung' : 'Freigeben'}
                  </button>
                )}
                {c.status !== 'hidden' && (
                  <button type="button" className={icon} disabled={busy === c.id} onClick={() => act(c.id, 'hide')}>
                    <EyeOff className="h-3.5 w-3.5" /> Ausblenden
                  </button>
                )}
                <button type="button" className={`${icon} text-red-300`} disabled={busy === c.id} onClick={() => act(c.id, 'delete')}>
                  <Trash2 className="h-3.5 w-3.5" /> Löschen
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
