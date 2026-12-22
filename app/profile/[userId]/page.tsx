'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { Check, Library, Link2, Lock, Pencil, UserX } from 'lucide-react'
import AppShell from '@/components/AppShell'
import { ProfileHero, ShowcaseGrid, type ShowcaseCollection } from '@/components/profile/ProfileHero'
import { EmptyState, btn } from '@/components/ui/controls'
import type { ProfileTheme } from '@/lib/profile-theme'
import BackLink from '@/components/ui/BackLink'
import { useI18n } from '@/lib/i18n/client'
import { ACHIEVEMENTS, getRarityColor, localDescription, localName } from '@/lib/achievements'

interface PublicProfile {
  id: string
  name: string
  image: string | null
  isVerified: boolean
  badge: string | null
  bio: string | null
  bannerImage: string | null
  profileTheme: ProfileTheme
  memberSince: string
  achievementsCount: number
  achievements?: string[]
  topCollections: ShowcaseCollection[]
  totalCollections: number
  completedCollections: number
  totalItems: number
  totalOwnedItems: number
  isPrivate?: false
}

type LoadState =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'error' }
  | { kind: 'private'; name: string }
  | { kind: 'ready'; profile: PublicProfile }

export default function PublicProfilePage() {
  const params = useParams()
  const userId = params.userId as string
  const { data: session } = useSession()
  const [state, setState] = useState<LoadState>({ kind: 'loading' })
  const [copied, setCopied] = useState(false)
  const isOwn = session?.user?.id === userId
  const { messages, locale } = useI18n()
  const P = messages.publicProfile

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    setState({ kind: 'loading' })
    fetch(`/api/profile/${encodeURIComponent(userId)}`)
      .then(async (res) => {
        if (cancelled) return
        if (res.status === 404) return setState({ kind: 'missing' })
        if (!res.ok) return setState({ kind: 'error' })
        const data = await res.json()
        setState(data.isPrivate ? { kind: 'private', name: data.name } : { kind: 'ready', profile: data })
      })
      .catch(() => !cancelled && setState({ kind: 'error' }))
    return () => {
      cancelled = true
    }
  }, [userId])

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard can be blocked; the address bar still has the link
    }
  }

  const editAction = isOwn ? (
    <Link href="/profile" className={btn.ghost}>
      <Pencil className="h-4 w-4" aria-hidden="true" /> {P.edit}
    </Link>
  ) : null

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl">
        <BackLink />
        {state.kind === 'loading' && (
          <div className="animate-pulse overflow-hidden rounded-[26px] bg-[var(--bg-secondary)]">
            <div className="h-36 bg-[var(--bg-tertiary)] sm:h-52" />
            <div className="space-y-3 p-8">
              <div className="h-10 w-64 rounded-full bg-[var(--bg-tertiary)]" />
              <div className="h-4 w-96 max-w-full rounded-full bg-[var(--bg-tertiary)]" />
            </div>
          </div>
        )}

        {state.kind === 'missing' && (
          <EmptyState icon={<UserX className="h-6 w-6" />} title={P.missingTitle}>
            {P.missingBody}
          </EmptyState>
        )}

        {state.kind === 'error' && (
          <EmptyState
            icon={<UserX className="h-6 w-6" />}
            title={P.errorTitle}
            actions={
              <button type="button" className={btn.primary} onClick={() => window.location.reload()}>
                {P.retry}
              </button>
            }
          >
            {P.errorBody}
          </EmptyState>
        )}

        {state.kind === 'private' && (
          <EmptyState icon={<Lock className="h-6 w-6" />} title={P.privateTitle.replace('{name}', state.name)} actions={editAction}>
            {isOwn
              ? P.privateOwn
              : P.privateOther}
          </EmptyState>
        )}

        {state.kind === 'ready' && (
          <div className="space-y-10">
            <ProfileHero
              name={state.profile.name}
              image={state.profile.image}
              badge={state.profile.badge}
              isVerified={state.profile.isVerified}
              bio={state.profile.bio}
              bannerImage={state.profile.bannerImage}
              backdrop={state.profile.profileTheme?.backdrop}
              memberSince={state.profile.memberSince}
              favorites={state.profile.profileTheme?.favorites}
              stats={
                state.profile.profileTheme?.showStats === false
                  ? undefined
                  : [
                      { label: P.collections, value: state.profile.totalCollections },
                      { label: P.owned, value: state.profile.totalOwnedItems },
                      { label: P.completed, value: state.profile.completedCollections },
                      { label: P.achievements, value: state.profile.achievementsCount },
                    ]
              }
              actions={
                <>
                  {editAction}
                  <button type="button" onClick={copyLink} className={btn.ghost}>
                    {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Link2 className="h-4 w-4" aria-hidden="true" />}
                    {copied ? P.copied : P.copy}
                  </button>
                </>
              }
            />

            <section>
              <div className="mb-4 flex items-end justify-between gap-4">
                <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-[var(--text-primary)]">{P.shelf}</h2>
                {state.profile.totalCollections > state.profile.topCollections.length && (
                  <p className="text-sm text-[var(--text-muted)]">
                    {P.shelfCount.replace('{n}', String(state.profile.topCollections.length)).replace('{total}', String(state.profile.totalCollections))}
                  </p>
                )}
              </div>
              {state.profile.topCollections.length > 0 ? (
                <ShowcaseGrid collections={state.profile.topCollections} />
              ) : (
                <EmptyState icon={<Library className="h-6 w-6" />} title={P.shelfEmpty}>
                  {isOwn ? P.shelfEmptyOwn : P.shelfEmptyOther}
                </EmptyState>
              )}
            </section>

            {(() => {
              const earned = ACHIEVEMENTS.filter((a) => state.profile.achievements?.includes(a.id)).reverse()
              const order = ['legendary', 'epic', 'rare', 'uncommon', 'common']
              earned.sort((a, b) => order.indexOf(a.rarity) - order.indexOf(b.rarity))
              return (
                <section>
                  <div className="mb-4 flex items-end justify-between gap-4">
                    <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-[var(--text-primary)]">{P.achievementsTitle}</h2>
                    <p className="text-sm text-[var(--text-muted)]">
                      {earned.length} / {ACHIEVEMENTS.length}
                    </p>
                  </div>
                  {earned.length ? (
                    <ul className="flex flex-wrap gap-2">
                      {earned.map((a) => {
                        const color = getRarityColor(a.rarity)
                        return (
                          <li
                            key={a.id}
                            title={localDescription(a, locale)}
                            className="flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3.5 text-sm font-semibold text-[var(--text-primary)]"
                            style={{ borderColor: `color-mix(in srgb, ${color} 40%, transparent)`, backgroundColor: `color-mix(in srgb, ${color} 8%, var(--bg-secondary))` }}
                          >
                            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg-tertiary)] text-base" aria-hidden="true">
                              {a.badge}
                            </span>
                            {localName(a, locale)}
                          </li>
                        )
                      })}
                    </ul>
                  ) : (
                    <p className="text-sm text-[var(--text-muted)]">{P.achievementsEmpty}</p>
                  )}
                </section>
              )
            })()}
          </div>
        )}
      </div>
    </AppShell>
  )
}
