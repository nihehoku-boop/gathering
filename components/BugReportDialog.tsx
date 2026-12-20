'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePathname } from 'next/navigation'
import { Bug, Lightbulb, Loader2, X } from 'lucide-react'
import { useToast } from '@/components/Toaster'
import { useI18n } from '@/lib/i18n/client'
import { btn } from '@/components/ui/controls'
import { cn } from '@/lib/utils'

interface BugReportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

type Kind = 'bug' | 'idea'

/** Report a bug or suggest an idea. The page you are on is sent along. */
export default function BugReportDialog({ open, onOpenChange }: BugReportDialogProps) {
  const { messages } = useI18n()
  const T = messages.feedback
  const pathname = usePathname()
  const toast = useToast()
  const [kind, setKind] = useState<Kind>('bug')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const textRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!open) return
    textRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onOpenChange(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onOpenChange])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!description.trim()) return
    setSubmitting(true)
    try {
      const res = await fetch('/api/bug-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: description.trim(), kind, page: pathname }),
      })
      if (res.ok) {
        toast.success(T.thanks)
        setDescription('')
        onOpenChange(false)
      } else {
        toast.error(T.failed)
      }
    } catch {
      toast.error(T.failed)
    } finally {
      setSubmitting(false)
    }
  }

  if (!open || typeof document === 'undefined') return null

  const kinds: { id: Kind; label: string; icon: typeof Bug }[] = [
    { id: 'bug', label: T.bug, icon: Bug },
    { id: 'idea', label: T.idea, icon: Lightbulb },
  ]

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => e.target === e.currentTarget && onOpenChange(false)}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="feedback-title" className="w-full max-w-md rounded-[24px] bg-[var(--bg-secondary)] p-6 shadow-2xl ring-1 ring-[var(--border-hover)]">
        <div className="mb-1 flex items-start justify-between gap-3">
          <h2 id="feedback-title" className="text-xl font-bold tracking-[-0.01em] text-[var(--text-primary)]">
            {T.title}
          </h2>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="-mr-2 -mt-1 rounded-full p-2 text-[var(--text-muted)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]"
            aria-label={T.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mb-5 text-sm leading-relaxed text-[var(--text-secondary)]">{T.lead}</p>

        <form onSubmit={handleSubmit}>
          <div className="mb-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label={T.kindLabel}>
            {kinds.map((k) => (
              <button
                key={k.id}
                type="button"
                role="radio"
                aria-checked={kind === k.id}
                onClick={() => setKind(k.id)}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold smooth-transition',
                  kind === k.id
                    ? 'bg-[var(--accent-color)] text-[var(--accent-ink)]'
                    : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                )}
              >
                <k.icon className="h-4 w-4" />
                {k.label}
              </button>
            ))}
          </div>

          <label htmlFor="feedback-text" className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]">
            {kind === 'bug' ? T.bugLabel : T.ideaLabel}
          </label>
          <textarea
            id="feedback-text"
            ref={textRef}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={kind === 'bug' ? T.bugHint : T.ideaHint}
            rows={6}
            maxLength={5000}
            className="w-full resize-none rounded-xl border border-[var(--border-hover)] bg-[var(--bg-tertiary)] px-3 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-color)] focus:outline-none"
          />
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            {T.pageNote} <span className="font-mono">{pathname}</span>
          </p>

          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => onOpenChange(false)} disabled={submitting} className={btn.ghost}>
              {T.cancel}
            </button>
            <button type="submit" disabled={!description.trim() || submitting} className={cn(btn.primary, 'disabled:opacity-50')}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {T.send}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  )
}
