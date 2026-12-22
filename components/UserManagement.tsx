'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { BadgeCheck, Loader2, MailCheck, MailWarning, Trash2, UserX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAlert } from '@/hooks/useAlert'
import AlertDialog from './ui/alert-dialog'
import { AdminToolbar, formatDate } from './admin/AdminControls'

interface User {
  id: string
  name: string | null
  email: string
  image: string | null
  isAdmin: boolean
  isVerified: boolean
  isPrivate: boolean
  emailVerified: string | null
  createdAt: string
  _count: { collections: number; communityCollections: number }
}

const PAGE = 50

/** Accounts: search, filter, sort, verified badge and deletion */
export default function UserManagement() {
  const [users, setUsers] = useState<User[]>([])
  const [total, setTotal] = useState(0)
  const [abandoned, setAbandoned] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('newest')
  const [filter, setFilter] = useState('all')
  const [busy, setBusy] = useState<Set<string>>(new Set())
  const { alertDialog, showAlert, showConfirm, closeAlert } = useAlert()

  // Wait for a pause in typing instead of querying on every key
  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 300)
    return () => clearTimeout(t)
  }, [search])

  const load = useCallback(
    async (nextPage: number) => {
      setLoading(true)
      const params = new URLSearchParams({ sort, filter, page: String(nextPage), limit: String(PAGE) })
      if (query) params.set('search', query)
      try {
        const res = await fetch(`/api/admin/users?${params}`, { cache: 'no-store' })
        if (!res.ok) throw new Error()
        const data = await res.json()
        setUsers((prev) => (nextPage === 1 ? data.users : [...prev, ...data.users]))
        setTotal(data.pagination.total)
        setAbandoned(data.abandoned ?? 0)
        setPage(nextPage)
      } catch {
        showAlert({ title: 'Fehler', message: 'Nutzer konnten nicht geladen werden.', type: 'error' })
      } finally {
        setLoading(false)
      }
    },
    [sort, filter, query, showAlert]
  )
  useEffect(() => {
    load(1)
  }, [load])

  const withBusy = async (id: string, f: () => Promise<void>) => {
    setBusy((prev) => new Set(prev).add(id))
    try {
      await f()
    } finally {
      setBusy((prev) => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    }
  }

  const toggleBadge = (user: User) =>
    withBusy(user.id, async () => {
      const res = await fetch(`/api/admin/users/${user.id}/verify`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isVerified: !user.isVerified }),
      })
      if (res.ok) setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, isVerified: !u.isVerified } : u)))
      else showAlert({ title: 'Fehler', message: 'Abzeichen konnte nicht geändert werden.', type: 'error' })
    })

  const remove = async (user: User) => {
    const ok = await showConfirm({
      title: 'Konto löschen?',
      message: `${user.name || user.email} (${user.email}) wird mit ${user._count.collections} Sammlungen, Wunschliste und geteilten Listen endgültig gelöscht. Das lässt sich nur aus einer Sicherung zurückholen.`,
      type: 'warning',
      confirmText: 'Endgültig löschen',
      cancelText: 'Abbrechen',
    })
    if (!ok) return
    await withBusy(user.id, async () => {
      const res = await fetch(`/api/admin/users/${user.id}`, { method: 'DELETE' })
      if (res.ok) {
        setUsers((prev) => prev.filter((u) => u.id !== user.id))
        setTotal((n) => n - 1)
      } else {
        const data = await res.json().catch(() => ({}))
        showAlert({ title: 'Fehler', message: data.error || 'Das Konto konnte nicht gelöscht werden.', type: 'error' })
      }
    })
  }

  const cleanup = async () => {
    const ok = await showConfirm({
      title: `${abandoned} verwaiste Konten löschen?`,
      message:
        'Gelöscht werden nur Konten, deren E-Mail-Adresse nie bestätigt wurde, die älter als 30 Tage sind und weder Sammlungen, geteilte Listen noch Einträge auf der Wunschliste haben. Admins sind ausgenommen. Mit „Zeigen: Verwaist“ kannst du sie dir vorher ansehen.',
      type: 'warning',
      confirmText: `${abandoned} Konten löschen`,
      cancelText: 'Abbrechen',
    })
    if (!ok) return
    const res = await fetch('/api/admin/users/cleanup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expected: abandoned }),
    })
    const data = await res.json().catch(() => ({}))
    if (res.ok) showAlert({ title: 'Erledigt', message: `${data.deleted} Konten gelöscht.`, type: 'success' })
    else showAlert({ title: 'Nicht gelöscht', message: data.error || 'Aufräumen fehlgeschlagen.', type: 'error' })
    load(1)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--text-primary)]">Nutzer</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            {loading && users.length === 0 ? 'Lädt …' : `${total} ${total === 1 ? 'Konto' : 'Konten'}`}
          </p>
        </div>
        {abandoned > 0 && (
          <Button variant="outline" onClick={cleanup}>
            <UserX className="mr-2 h-4 w-4" />
            {abandoned} verwaiste Konten löschen
          </Button>
        )}
      </div>

      <AdminToolbar
        search={search}
        onSearch={setSearch}
        placeholder="Name oder E-Mail suchen"
        selects={[
          {
            label: 'Zeigen',
            value: filter,
            onChange: setFilter,
            options: [
              ['all', 'Alle'],
              ['collectors', 'Mit Sammlungen'],
              ['empty', 'Ohne Sammlungen'],
              ['emailConfirmed', 'E-Mail bestätigt'],
              ['emailUnconfirmed', 'E-Mail nicht bestätigt'],
              ['abandoned', 'Verwaist'],
              ['verifiedBadge', 'Mit Abzeichen'],
              ['private', 'Privates Profil'],
              ['admins', 'Admins'],
            ],
          },
          {
            label: 'Sortieren',
            value: sort,
            onChange: setSort,
            options: [
              ['newest', 'Neueste zuerst'],
              ['oldest', 'Älteste zuerst'],
              ['collections', 'Meiste Sammlungen'],
              ['name', 'Name A–Z'],
              ['email', 'E-Mail A–Z'],
            ],
          },
        ]}
      />

      {users.length === 0 && !loading ? (
        <p className="py-10 text-center text-[var(--text-secondary)]">Keine Nutzer gefunden.</p>
      ) : (
        <ul className="divide-y divide-[var(--border-color)] overflow-hidden rounded-xl border border-[var(--border-color)]">
          {users.map((user) => (
            <li key={user.id} className="flex items-center gap-3 px-3 py-2.5">
              {user.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.image} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--bg-tertiary)] font-semibold text-[var(--text-secondary)]">
                  {(user.name || user.email)[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <Link href={`/profile/${user.id}`} className="truncate font-medium text-[var(--text-primary)] hover:underline">
                    {user.name || user.email}
                  </Link>
                  {user.isVerified && <BadgeCheck className="h-4 w-4 shrink-0 text-[var(--info-color)]" aria-label="Abzeichen" />}
                  {user.isAdmin && (
                    <span className="rounded bg-[var(--accent-color)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-ink)]">Admin</span>
                  )}
                  {user.isPrivate && <span className="rounded bg-[var(--bg-tertiary)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]">privat</span>}
                </div>
                <div className="flex items-center gap-1 truncate text-sm text-[var(--text-secondary)]">
                  {user.emailVerified ? (
                    <MailCheck className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" aria-label="E-Mail bestätigt" />
                  ) : (
                    <MailWarning className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-label="E-Mail nicht bestätigt" />
                  )}
                  <span className="truncate">{user.email}</span>
                </div>
                <div className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  seit {formatDate(user.createdAt)} · {user._count.collections} {user._count.collections === 1 ? 'Sammlung' : 'Sammlungen'}
                  {user._count.communityCollections > 0 && ` · ${user._count.communityCollections} geteilt`}
                </div>
              </div>
              {busy.has(user.id) ? (
                <Loader2 className="h-4 w-4 animate-spin text-[var(--text-secondary)]" />
              ) : (
                <div className="flex shrink-0 gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toggleBadge(user)}
                    title={user.isVerified ? 'Abzeichen entfernen' : 'Abzeichen vergeben'}
                  >
                    <BadgeCheck className="h-4 w-4 sm:mr-1.5" />
                    <span className="hidden sm:inline">{user.isVerified ? 'Abzeichen weg' : 'Abzeichen'}</span>
                  </Button>
                  {!user.isAdmin && (
                    <Button size="sm" variant="outline" onClick={() => remove(user)} title="Konto löschen" aria-label="Konto löschen">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {users.length < total && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={() => load(page + 1)} disabled={loading}>
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Weitere laden ({total - users.length})
          </Button>
        </div>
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
