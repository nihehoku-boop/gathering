'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, FileUp, Loader2, Plus, X } from 'lucide-react'
import { btn } from '@/components/ui/controls'
import { useI18n } from '@/lib/i18n/client'
import { cn } from '@/lib/utils'

type Row = {
  code: string
  title: string
  matched: number
  alreadyOwned: number
  unknown: string
  unknownCount: number
  newCollection: boolean
}
type Result = { rows: Row[]; unread: string[]; marked?: number; created?: number }

/**
 * Paste a list such as "LTB 1-250, Spezial 12" and tick those issues. The
 * server reads the text; this shows what it found before anything changes.
 */
export default function SeriesImportDialog({
  onClose,
  onDone,
  onBackup,
}: {
  onClose: () => void
  onDone: () => void
  onBackup: () => void
}) {
  const T = useI18n().messages.seriesImport
  const [text, setText] = useState('')
  const [preview, setPreview] = useState<Result | null>(null)
  const [done, setDone] = useState<Result | null>(null)
  const [busy, setBusy] = useState<'check' | 'apply' | null>(null)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const areaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose()
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    areaRef.current?.focus()
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [busy, onClose])

  const send = async (commit: boolean) => {
    setBusy(commit ? 'apply' : 'check')
    setError('')
    try {
      const res = await fetch('/api/collections/import-series', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, commit }),
      })
      if (!res.ok) throw new Error()
      const data: Result = await res.json()
      if (commit) {
        setDone(data)
        onDone()
      } else setPreview(data)
    } catch {
      setError(T.failed)
    } finally {
      setBusy(null)
    }
  }

  const loadFile = async (file: File | undefined) => {
    if (!file) return
    setText((await file.text()).slice(0, 200_000))
    setPreview(null)
  }

  if (typeof document === 'undefined') return null

  const toMark = preview ? preview.rows.reduce((n, r) => n + r.matched - r.alreadyOwned, 0) : 0

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="series-import-title" className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-[26px] bg-[var(--bg-secondary)] shadow-2xl">
        <div className="flex items-start justify-between gap-4 p-5 pb-0 sm:p-6 sm:pb-0">
          <div>
            <h2 id="series-import-title" className="text-lg font-bold text-[var(--text-primary)]">
              {T.title}
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">{T.lead}</p>
          </div>
          <button type="button" onClick={onClose} className={cn(btn.icon, 'shrink-0')} aria-label={T.close} disabled={!!busy}>
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          {done ? (
            <div className="flex items-start gap-3 rounded-2xl bg-[var(--bg-tertiary)] p-4" role="status">
              <Check className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {T.done.replace('{n}', (done.marked ?? 0).toLocaleString())}
                {done.created ? T.doneCreated.replace('{c}', String(done.created)) : ''}
              </p>
            </div>
          ) : preview ? (
            <div className="space-y-4">
              {preview.rows.length === 0 ? (
                <p className="rounded-2xl bg-[var(--bg-tertiary)] p-4 text-sm text-[var(--text-secondary)]">{T.nothing}</p>
              ) : (
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-[var(--text-primary)]">{T.found}</h3>
                  <ul className="divide-y divide-[var(--border-color)] overflow-hidden rounded-2xl border border-[var(--border-color)]">
                    {preview.rows.map((r) => {
                      const fresh = r.matched - r.alreadyOwned
                      return (
                        <li key={r.code} className="px-4 py-3">
                          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                            <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                              {r.title}
                              {r.newCollection && r.matched > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-tertiary)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                                  <Plus className="h-3 w-3" aria-hidden="true" />
                                  {T.newCollection}
                                </span>
                              )}
                            </span>
                            <span className="text-sm tabular-nums text-[var(--text-secondary)]">
                              {r.matched.toLocaleString()} {T.issues}
                              {' · '}
                              <span className={fresh ? 'font-semibold text-[var(--accent-text)]' : ''}>
                                {fresh ? T.newOnes.replace('{n}', fresh.toLocaleString()) : T.allOwned}
                              </span>
                            </span>
                          </div>
                          {r.unknownCount > 0 && (
                            <p className="mt-1 text-xs text-[var(--text-muted)]">
                              {T.unknown.replace('{list}', r.unknown)}
                              {r.unknownCount > 200 ? T.unknownMore.replace('{n}', String(r.unknownCount - 200)) : ''}
                            </p>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}
              {preview.unread.length > 0 && (
                <div>
                  <h3 className="mb-1 text-sm font-semibold text-[var(--text-primary)]">{T.unread}</h3>
                  <ul className="space-y-0.5 text-xs text-[var(--text-muted)]">
                    {preview.unread.map((l, i) => (
                      <li key={i} className="truncate font-mono">
                        {l}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="text-xs text-[var(--text-muted)]">{T.onlyAdds}</p>
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                ref={areaRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={T.placeholder}
                rows={9}
                spellCheck={false}
                aria-label={T.title}
                className="w-full resize-y rounded-2xl border border-[var(--border-color)] bg-[var(--bg-primary)] p-4 font-mono text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-color)] focus:outline-none"
              />
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">{T.examples}</p>
              <input ref={fileRef} type="file" accept=".txt,.csv,.tsv,text/plain,text/csv" className="hidden" onChange={(e) => loadFile(e.target.files?.[0])} />
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                  <FileUp className="h-4 w-4" aria-hidden="true" />
                  {T.fromFile}
                </button>
                <button type="button" onClick={onBackup} className="text-sm text-[var(--text-muted)] underline-offset-2 hover:text-[var(--text-primary)] hover:underline">
                  {T.backup}
                </button>
              </div>
            </div>
          )}
          {error && (
            <p className="mt-3 text-sm text-[var(--danger-color)]" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--border-color)] p-4 sm:px-6">
          {done ? (
            <button type="button" onClick={onClose} className={btn.primary}>
              {T.close}
            </button>
          ) : preview ? (
            <>
              <button type="button" onClick={() => setPreview(null)} className={btn.ghost} disabled={!!busy}>
                {T.back}
              </button>
              <button type="button" onClick={() => send(true)} className={btn.primary} disabled={!!busy || toMark === 0}>
                {busy === 'apply' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {busy === 'apply' ? T.applying : T.apply.replace('{n}', toMark.toLocaleString())}
              </button>
            </>
          ) : (
            <button type="button" onClick={() => send(false)} className={btn.primary} disabled={!!busy || !text.trim()}>
              {busy === 'check' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {busy === 'check' ? T.checking : T.check}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
