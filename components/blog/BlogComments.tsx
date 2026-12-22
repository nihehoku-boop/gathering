'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { Flag, Pencil, Reply, Trash2 } from 'lucide-react'
import { useI18n } from '@/lib/i18n/client'
import { btn } from '@/components/ui/button-styles'
import type { CommentView } from '@/lib/blog-comments'

const MAX = 1000

type Data = { allowComments: boolean; signedIn: boolean; comments: CommentView[] }

/** Comments under a blog post: anyone reads, signed-in readers write */
export default function BlogComments({ slug }: { slug: string }) {
  const { messages, locale } = useI18n()
  const C = messages.blog.comments
  const { status } = useSession()
  const [data, setData] = useState<Data | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const load = useCallback(async () => {
    const res = await fetch(`/api/blog/${encodeURIComponent(slug)}/comments`, { cache: 'no-store' })
    if (res.ok) setData(await res.json())
  }, [slug])

  useEffect(() => {
    if (status !== 'loading') load()
  }, [load, status])

  // Jump to a comment linked from a notification once the list is there
  useEffect(() => {
    if (!data || !window.location.hash.startsWith('#c-')) return
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: 'center' })
  }, [data])

  const errorText = (code: string | undefined) =>
    code === 'rate' ? C.errorRate : code === 'length' ? C.errorLength : code === 'unconfirmed' ? C.errorUnconfirmed : code === 'too-late' ? C.errorTooLate : C.error

  const send = async (body: string, parentId?: string): Promise<string | null> => {
    const res = await fetch(`/api/blog/${encodeURIComponent(slug)}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body, parentId }),
    })
    const json = (await res.json().catch(() => ({}))) as { error?: string; held?: boolean }
    if (!res.ok) return errorText(json.error)
    setNotice(json.held ? C.heldSent : null)
    await load()
    return null
  }

  const total = data ? data.comments.reduce((n, c) => n + (c.status === 'deleted' ? 0 : 1) + c.replies.filter((r) => r.status !== 'deleted').length, 0) : 0

  return (
    <section aria-labelledby="comments-title" className="mt-12 border-t border-[var(--border-color)] pt-8">
      <h2 id="comments-title" className="text-2xl font-bold tracking-[-0.02em] text-[var(--text-primary)]">
        {C.title}
        {total > 0 && <span className="ml-2 text-base font-medium tabular-nums text-[var(--text-muted)]" aria-label={total === 1 ? C.countOne : C.count.replace('{n}', String(total))}>{total}</span>}
      </h2>

      {!data ? (
        <p className="mt-4 text-sm text-[var(--text-muted)]">{C.loading}</p>
      ) : (
        <>
          {data.allowComments ? (
            data.signedIn ? (
              <div className="mt-5">
                <Composer placeholder={C.placeholder} submitLabel={C.send} onSubmit={(body) => send(body)} />
                <p className="mt-2 text-xs text-[var(--text-muted)]">{C.rules}</p>
              </div>
            ) : (
              <Link href={`/auth/signin?callbackUrl=${encodeURIComponent(`/blog/${slug}#comments-title`)}`} className={`${btn.primary} mt-5`}>
                {C.signIn}
              </Link>
            )
          ) : (
            <p className="mt-4 text-sm text-[var(--text-secondary)]">{C.closed}</p>
          )}

          {notice && <p role="status" className="mt-4 rounded-xl bg-[var(--bg-secondary)] px-4 py-3 text-sm text-[var(--text-secondary)]">{notice}</p>}

          {data.comments.length === 0 ? (
            data.allowComments && <p className="mt-6 text-sm text-[var(--text-muted)]">{C.none}</p>
          ) : (
            <ol className="mt-8 space-y-6">
              {data.comments.map((c) => (
                <li key={c.id}>
                  <Comment comment={c} locale={locale} canReply={data.allowComments && data.signedIn && c.status === 'visible'} onReply={(body) => send(body, c.id)} onChange={load} errorText={errorText} />
                  {c.replies.length > 0 && (
                    <ol className="mt-4 space-y-4 border-l-2 border-[var(--border-color)] pl-4 sm:ml-5 sm:pl-6">
                      {c.replies.map((r) => (
                        <li key={r.id}>
                          <Comment comment={r} locale={locale} canReply={false} onChange={load} errorText={errorText} />
                        </li>
                      ))}
                    </ol>
                  )}
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  )
}

function Composer({
  placeholder,
  submitLabel,
  onSubmit,
  onCancel,
  initial = '',
  autoFocus,
}: {
  placeholder: string
  submitLabel: string
  onSubmit: (body: string) => Promise<string | null>
  onCancel?: () => void
  initial?: string
  autoFocus?: boolean
}) {
  const { messages } = useI18n()
  const C = messages.blog.comments
  const [body, setBody] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const left = MAX - body.length

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!body.trim() || left < 0) return setError(C.errorLength)
    setBusy(true)
    setError(null)
    const failed = await onSubmit(body)
    setBusy(false)
    if (failed) setError(failed)
    else if (!initial) setBody('')
  }

  return (
    <form onSubmit={submit}>
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        rows={3}
        maxLength={MAX + 200}
        autoFocus={autoFocus}
        className="block w-full resize-y rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] px-4 py-3 text-[15px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-color)] focus:outline-none"
      />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy || !body.trim() || left < 0} className={btn.primary}>
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className={btn.ghost}>
            {C.cancel}
          </button>
        )}
        <span className={`ml-auto text-xs tabular-nums ${left < 0 ? 'text-[var(--danger-color)]' : 'text-[var(--text-muted)]'}`}>{C.chars.replace('{n}', String(left))}</span>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-[var(--danger-color)]">
          {error}
        </p>
      )}
    </form>
  )
}

function Comment({
  comment: c,
  locale,
  canReply,
  onReply,
  onChange,
  errorText,
}: {
  comment: CommentView
  locale: string
  canReply: boolean
  onReply?: (body: string) => Promise<string | null>
  onChange: () => Promise<void>
  errorText: (code: string | undefined) => string
}) {
  const { messages } = useI18n()
  const C = messages.blog.comments
  const [mode, setMode] = useState<'read' | 'edit' | 'reply'>('read')
  const [info, setInfo] = useState<string | null>(null)

  if (c.status === 'deleted')
    return (
      <p id={`c-${c.id}`} className="text-sm italic text-[var(--text-muted)]">
        {C.deleted}
      </p>
    )

  const name = c.author?.isAdmin ? c.author.name || C.admin : c.author?.name || C.collector
  const date = new Date(c.createdAt).toLocaleDateString(locale === 'de' ? 'de-DE' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' })

  const save = async (body: string) => {
    const res = await fetch(`/api/blog/comments/${c.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body }) })
    const json = (await res.json().catch(() => ({}))) as { error?: string }
    if (!res.ok) return errorText(json.error)
    setMode('read')
    await onChange()
    return null
  }

  const remove = async () => {
    if (!window.confirm(C.deleteConfirm)) return
    const res = await fetch(`/api/blog/comments/${c.id}`, { method: 'DELETE' })
    if (res.ok) await onChange()
    else setInfo(C.error)
  }

  const report = async () => {
    const reason = window.prompt(C.reportPrompt)
    if (reason === null) return
    const res = await fetch(`/api/blog/comments/${c.id}/report`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason }) })
    setInfo(res.ok ? C.reported : C.error)
  }

  const action = 'inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]'

  return (
    <article id={`c-${c.id}`} className="scroll-mt-24">
      <header className="flex items-center gap-2.5">
        {c.author?.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.author.image} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
        ) : (
          <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-tertiary)] text-sm font-bold text-[var(--text-secondary)]">
            {name.slice(0, 1).toUpperCase()}
          </span>
        )}
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-[var(--text-primary)]">
            {name}
            {c.author?.isAdmin && <span className="ml-1.5 rounded-full bg-[var(--accent-color)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent-ink)]">Colletro</span>}
          </span>
          <span className="block text-xs text-[var(--text-muted)]">
            <time dateTime={c.createdAt}>{date}</time>
            {c.editedAt && ` · ${C.edited}`}
          </span>
        </span>
      </header>

      {mode === 'edit' ? (
        <div className="mt-3">
          <Composer initial={c.body} placeholder={C.placeholder} submitLabel={C.save} onSubmit={save} onCancel={() => setMode('read')} autoFocus />
        </div>
      ) : (
        <p className="mt-2 whitespace-pre-line break-words text-[15px] leading-relaxed text-[var(--text-primary)]">{c.body}</p>
      )}

      {c.status === 'held' && <p className="mt-2 text-xs font-medium text-[var(--warning-color,#d4a017)]">{C.held}</p>}

      {mode !== 'edit' && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          {canReply && onReply && (
            <button type="button" className={action} onClick={() => setMode(mode === 'reply' ? 'read' : 'reply')}>
              <Reply className="h-3.5 w-3.5" aria-hidden="true" />
              {C.reply}
            </button>
          )}
          {c.mine && c.editableUntil && (
            <button type="button" className={action} onClick={() => setMode('edit')}>
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              {C.edit}
            </button>
          )}
          {c.mine && (
            <button type="button" className={action} onClick={remove}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              {C.delete}
            </button>
          )}
          {!c.mine && c.status === 'visible' && <ReportButton className={action} onReport={report} />}
        </div>
      )}
      {info && <p role="status" className="mt-1 text-xs text-[var(--text-secondary)]">{info}</p>}

      {mode === 'reply' && onReply && (
        <div className="mt-3">
          <Composer
            placeholder={C.replyPlaceholder}
            submitLabel={C.sendReply}
            autoFocus
            onSubmit={async (body) => {
              const failed = await onReply(body)
              if (!failed) setMode('read')
              return failed
            }}
            onCancel={() => setMode('read')}
          />
        </div>
      )}
    </article>
  )
}

/** Only signed-in readers can report */
function ReportButton({ className, onReport }: { className: string; onReport: () => void }) {
  const { messages } = useI18n()
  const { status } = useSession()
  if (status !== 'authenticated') return null
  return (
    <button type="button" className={className} onClick={onReport}>
      <Flag className="h-3.5 w-3.5" aria-hidden="true" />
      {messages.blog.comments.report}
    </button>
  )
}
