'use client'

import { Fragment, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { ArrowLeft, Check, ChevronDown, Plus } from 'lucide-react'
import { useI18n } from '@/lib/i18n/client'
import { useToast } from '@/components/Toaster'
import { SearchField, EmptyState, btn } from '@/components/ui/controls'
import { skipOptimization } from '@/components/catalog/CatalogCard'
import InducksCredit from './InducksCredit'
import { RIGHTS_HOLDER, type CoverCredit } from '@/lib/cover-credits'
import IssueContents from './IssueContents'

type Variant = { code: string; number: string; variant: string | null; title: string | null; date: string | null; pages: number | null; price: string | null; comment: string | null; printRun: string | null; image?: string | null; reissue?: boolean }
type Issue = { base: string; cover: string | null; variants: Variant[] }
type Series = {
  code: string
  title: string
  kind: 'pocket' | 'magazine' | 'album' | 'oneshot' | 'other'
  category: string | null
  publisher: string | null
  issueCount: number
  firstDate: string | null
  lastDate: string | null
  active: boolean
  listId: string | null
  coverImage: string | null
  coverCredit: CoverCredit | null
  myCollectionId: string | null
  issues: Issue[]
}

const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export default function SeriesDetail({ slug, initial, intro }: { slug: string; initial?: Series; intro?: string | null }) {
  const { messages, locale } = useI18n()
  const S = messages.series
  const T = messages.stories
  const router = useRouter()
  const toast = useToast()
  const { status } = useSession()
  const [series, setSeries] = useState<Series | null>(initial ?? null)
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'failed'>(initial ? 'ready' : 'loading')
  const [adding, setAdding] = useState(false)
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<Record<string, number>>({})
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  useEffect(() => {
    // Server-rendered pages arrive with the data already
    if (initial) return
    fetch(`/api/series/${slug}`)
      .then(async (r) => {
        if (r.status === 404) return setState('missing')
        if (!r.ok) throw new Error()
        setSeries(await r.json())
        setState('ready')
      })
      .catch(() => setState('failed'))
  }, [slug])

  const today = new Date().toISOString().slice(0, 10)
  const formatDate = (d: string | null) => {
    if (!d) return ''
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return new Date(d + 'T12:00:00').toLocaleDateString(locale === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    if (/^\d{4}-\d{2}$/.test(d)) return new Date(d + '-15T12:00:00').toLocaleDateString(locale === 'de' ? 'de-DE' : 'en-GB', { month: 'short', year: 'numeric' })
    return d
  }

  const visible = useMemo(() => {
    if (!series) return []
    const q = normalize(query.trim())
    return q ? series.issues.filter((i) => i.variants.some((v) => normalize(`${v.number} ${v.title ?? ''}`).includes(q))) : series.issues
  }, [series, query])

  const add = async () => {
    if (!series) return
    if (status !== 'authenticated') return router.push(`/auth/signin?callbackUrl=/series/${slug}`)
    setAdding(true)
    try {
      let listId = series.listId
      if (!listId) {
        const res = await fetch(`/api/series/${slug}/list`, { method: 'POST' })
        if (!res.ok) throw new Error()
        listId = (await res.json()).listId as string
      }
      const res = await fetch(`/api/recommended-collections/${listId}/add-to-account`, { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error)
      setSeries({ ...series, listId, myCollectionId: data.id })
      window.dispatchEvent(new CustomEvent('collectionsUpdated'))
      toast.success(S.addedBody.replace('{name}', data.name ?? series.title))
    } catch (error) {
      toast.error((error as Error)?.message || S.addFailed)
    } finally {
      setAdding(false)
    }
  }

  if (state === 'loading') {
    return (
      <div aria-busy="true" className="animate-pulse">
        <div className="mb-3 h-4 w-24 rounded bg-[var(--bg-secondary)]" />
        <div className="mb-8 h-12 w-2/3 rounded bg-[var(--bg-secondary)]" />
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="mb-2 h-12 rounded-xl bg-[var(--bg-secondary)]" />
        ))}
      </div>
    )
  }
  if (state !== 'ready' || !series) {
    return (
      <EmptyState title={state === 'missing' ? S.notFound : S.loadError} actions={<Link href="/series" className={btn.ghost}>{S.back}</Link>} />
    )
  }

  const startYear = series.firstDate?.slice(0, 4)
  const endYear = series.lastDate?.slice(0, 4)
  const span = startYear ? (series.active ? S.since.replace('{year}', startYear) : endYear && endYear !== startYear ? `${startYear}–${endYear}` : startYear) : null
  const hasCovers = series.issues.some((i) => i.cover)

  return (
    <div>
      <Link href="/series" className="mb-4 inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
        <ArrowLeft className="h-4 w-4" />
        {S.back}
      </Link>

      <header className="mb-8 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 items-center gap-5">
          {series.coverImage && (
            <span className="relative hidden h-24 w-28 shrink-0 sm:block">
              <Image src={series.coverImage} alt={series.title} fill sizes="112px" className="object-contain" unoptimized={skipOptimization(series.coverImage)} />
            </span>
          )}
          <div className="min-w-0">
            <div className="mb-2 text-sm text-[var(--text-secondary)]">{S.kindLabel[series.kind]}</div>
            <h1 className="break-words text-[32px] font-extrabold leading-[1.04] tracking-[-0.03em] text-[var(--text-primary)] sm:text-[44px]">{series.title}</h1>
            <p className="mt-2 text-[var(--text-secondary)]">
              {[(series.issueCount === 1 ? S.issuesOne : S.issues.replace('{n}', series.issueCount.toLocaleString())), span, series.publisher ? S.published.replace('{publisher}', series.publisher) : null]
                .filter(Boolean)
                .join(', ')}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          {series.myCollectionId ? (
            <Link href={`/collections/${series.myCollectionId}`} className={btn.primary}>
              <Check className="h-4 w-4" />
              {S.open}
            </Link>
          ) : (
            <button type="button" onClick={add} disabled={adding || status === 'loading'} className={btn.primary}>
              <Plus className="h-4 w-4" />
              {status === 'unauthenticated' ? S.signIn : adding ? S.adding : S.add}
            </button>
          )}
        </div>
      </header>

      {intro && <p className="-mt-3 mb-7 max-w-3xl leading-relaxed text-[var(--text-secondary)]">{intro}</p>}

      {!hasCovers && <p className="mb-5 max-w-2xl text-sm text-[var(--text-muted)]">{S.noCoversNote}</p>}

      {series.issues.length > 12 && (
        <SearchField value={query} onChange={setQuery} placeholder={`${S.columns.number}, ${S.columns.title}`} label={S.search} className="mb-4 w-full sm:w-[320px]" />
      )}

      <div className="overflow-hidden rounded-2xl bg-[var(--bg-secondary)]">
        <table className="w-full text-left text-sm">
          <thead className="text-[var(--text-muted)]">
            <tr className="border-b border-[var(--border-color)]">
              <th scope="col" className="w-[1%] whitespace-nowrap px-4 py-3 font-medium">{S.columns.number}</th>
              <th scope="col" className="px-2 py-3 font-medium">{S.columns.title}</th>
              <th scope="col" className="hidden whitespace-nowrap px-4 py-3 font-medium sm:table-cell">{S.columns.date}</th>
              <th scope="col" className="hidden whitespace-nowrap px-4 py-3 text-right font-medium md:table-cell">{S.columns.pages}</th>
              <th scope="col" className="hidden whitespace-nowrap px-4 py-3 text-right font-medium lg:table-cell">{S.columns.price}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-color)]">
            {visible.map((issue) => {
              const shown = issue.variants[picked[issue.base] ?? 0] ?? issue.variants[0]
              const upcoming = !!shown.date && shown.date.slice(0, 10) > today
              // Inducks notes can be long editorial remarks; only the short ones on variants say what sets a cover apart
              const note = issue.variants.length > 1 && shown.comment && shown.comment.length <= 140 ? shown.comment : null
              const details = [note, shown.printRun && shown.printRun.length <= 40 ? S.printRun.replace('{n}', shown.printRun) : null].filter(Boolean).join(', ')
              return (
                <Fragment key={issue.base}>
                <tr className="align-top hover:bg-[var(--bg-tertiary)]">
                  <td className="whitespace-nowrap px-4 py-2.5 font-display font-bold tabular-nums text-[var(--text-primary)]">
                    <button
                      type="button"
                      onClick={() => setExpanded((prev) => ({ ...prev, [issue.base]: !prev[issue.base] }))}
                      aria-expanded={!!expanded[issue.base]}
                      aria-label={`${expanded[issue.base] ? T.hideContents : T.showContents}: ${issue.base}`}
                      className="-ml-1 inline-flex items-center gap-1 rounded-md px-1 hover:bg-[var(--bg-primary)]"
                    >
                      <ChevronDown className={`h-3.5 w-3.5 text-[var(--text-muted)] transition-transform ${expanded[issue.base] ? 'rotate-180' : ''}`} />
                      {issue.base}
                    </button>
                  </td>
                  <td className="px-2 py-2.5">
                    <span className="flex items-start gap-3">
                      {hasCovers && (
                        <span className="relative h-11 w-[30px] shrink-0 overflow-hidden rounded-[3px] bg-[var(--bg-tertiary)]">
                          {(() => {
                            // The list's cover is the regular edition; other covers only when we have their picture
                            const src = (picked[issue.base] ?? 0) === 0 ? issue.cover : shown.image
                            return src ? (
                              <Image src={src} alt={`${series.title} ${issue.base}${shown.title ? `: ${shown.title}` : ''}`} fill sizes="60px" className="object-cover" loading="lazy" unoptimized={skipOptimization(src)} />
                            ) : null
                          })()}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className={shown.title ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}>{shown.title || S.untitled}</span>
                          {upcoming && <span className="shrink-0 rounded-full bg-[var(--info-color)] px-2 py-0.5 text-[11px] font-bold text-white">{S.announced}</span>}
                        </span>
                        {issue.variants.length > 1 && (
                          <span role="group" aria-label={S.variants} className="mt-1.5 flex flex-wrap items-center gap-1">
                            {issue.variants.map((v, index) => {
                              const active = index === (picked[issue.base] ?? 0)
                              return (
                                <button
                                  key={v.code}
                                  type="button"
                                  aria-pressed={active}
                                  title={v.comment ?? undefined}
                                  onClick={() => setPicked((prev) => ({ ...prev, [issue.base]: index }))}
                                  className={
                                    'h-6 min-w-6 rounded-full px-2 text-[11px] font-bold transition-colors ' +
                                    (active
                                      ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                                      : 'bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]')
                                  }
                                >
                                  {v.reissue ? S.reissue : v.variant ?? S.regular}
                                </button>
                              )
                            })}
                          </span>
                        )}
                        {details && <span className="mt-1 block text-xs text-[var(--text-secondary)]">{details}</span>}
                        <span className="block text-xs text-[var(--text-muted)] sm:hidden">{formatDate(shown.date)}</span>
                      </span>
                    </span>
                  </td>
                  <td className="hidden whitespace-nowrap px-4 py-2.5 text-[var(--text-secondary)] sm:table-cell">{formatDate(shown.date)}</td>
                  <td className="hidden whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-[var(--text-secondary)] md:table-cell">{shown.pages ?? ''}</td>
                  <td className="hidden whitespace-nowrap px-4 py-2.5 text-right text-[var(--text-secondary)] lg:table-cell">{shown.price ?? ''}</td>
                </tr>
                {expanded[issue.base] && (
                  <tr>
                    <td colSpan={5} className="bg-[var(--bg-primary)] px-4 py-3 sm:pl-12">
                      <IssueContents codes={issue.variants.filter((v) => !v.reissue).map((v) => v.code)} />
                    </td>
                  </tr>
                )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>

      {series.coverCredit && (
        <p className="mt-8 text-sm text-[var(--text-muted)]">
          {S.coversFrom}{' '}
          {series.coverCredit.sources.map((src, i) => (
            <span key={src.url}>
              {i > 0 && (i === series.coverCredit!.sources.length - 1 ? ` ${S.and} ` : ', ')}
              <a href={src.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[var(--text-primary)]">
                {src.name}
              </a>
            </span>
          ))}
          . © {RIGHTS_HOLDER}.
        </p>
      )}
      <InducksCredit className={series.coverCredit ? 'mt-2' : 'mt-8'} />
    </div>
  )
}
