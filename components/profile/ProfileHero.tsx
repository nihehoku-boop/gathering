'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { useI18n } from '@/lib/i18n/client'
import { BadgeCheck, Lock, Star } from 'lucide-react'
import { getBadgeEmoji } from '@/lib/badges'
import { FAVORITE_KINDS, getBackdrop, type FavoriteKind, type Favorites } from '@/lib/profile-theme'
import { characterHref, personHref, storyHref } from '@/lib/inducks-shared'
import { cn } from '@/lib/utils'

export interface ProfileHeroProps {
  name: string
  image?: string | null
  badge?: string | null
  isVerified?: boolean
  bio?: string | null
  bannerImage?: string | null
  backdrop?: string
  memberSince?: string | Date | null
  stats?: { label: string; value: number | string }[]
  favorites?: Favorites
  actions?: ReactNode
  /** Smaller type for the editor preview */
  compact?: boolean
}

const FAVORITE_HREF: Record<FavoriteKind, (code: string) => string> = { character: characterHref, person: personHref, story: storyHref }

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || '?'
  )
}

/** Banner, avatar, name and numbers. Used by the public profile and the editor preview, so both look the same. */
export function ProfileHero({ name, image, badge, isVerified, bio, bannerImage, backdrop, memberSince, stats, favorites, actions, compact }: ProfileHeroProps) {
  const back = getBackdrop(backdrop)
  const badgeEmoji = getBadgeEmoji(badge)
  const { messages, locale } = useI18n()
  const P = messages.publicProfile
  const tag = locale === 'de' ? 'de-DE' : 'en-US'
  const since = memberSince ? new Date(memberSince) : null
  const favs = FAVORITE_KINDS.flatMap((kind) => (favorites?.[kind] ? [{ kind, ...favorites[kind]! }] : []))

  return (
    <section className="overflow-hidden rounded-[26px] bg-[var(--bg-secondary)]">
      <div
        className={cn('relative w-full bg-cover bg-center', compact ? 'h-28' : 'h-36 sm:h-52')}
        style={bannerImage ? { backgroundImage: `url(${JSON.stringify(bannerImage)})` } : { background: back.css }}
        aria-hidden="true"
      />
      <div className={cn('relative', compact ? 'px-5 pb-5' : 'px-5 pb-6 sm:px-8 sm:pb-8')}>
        <div className="flex items-end justify-between gap-4">
          <div
            className={cn(
              'shrink-0 overflow-hidden rounded-full bg-[var(--bg-tertiary)] ring-[5px] ring-[var(--bg-secondary)]',
              compact ? '-mt-10 h-20 w-20' : '-mt-12 h-24 w-24 sm:-mt-16 sm:h-32 sm:w-32'
            )}
          >
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image} alt="" className="h-full w-full object-cover" />
            ) : (
              <div
                className={cn(
                  'flex h-full w-full items-center justify-center bg-[var(--accent-color)] font-extrabold text-[var(--accent-ink)]',
                  compact ? 'text-2xl' : 'text-3xl sm:text-4xl'
                )}
              >
                {initials(name)}
              </div>
            )}
          </div>
          {actions && <div className="flex flex-wrap items-center justify-end gap-2 pt-3">{actions}</div>}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1
            className={cn(
              'min-w-0 break-words font-extrabold leading-[1.02] tracking-[-0.03em] text-[var(--text-primary)]',
              compact ? 'text-[26px]' : 'text-[32px] sm:text-[44px]'
            )}
          >
            {name}
          </h1>
          {isVerified && <BadgeCheck className="h-6 w-6 shrink-0 text-[var(--info-color)]" aria-label={P.verified} />}
          {badgeEmoji && (
            <span className="inline-flex h-9 items-center rounded-full bg-[var(--bg-tertiary)] px-3 text-lg" title="Badge">
              {badgeEmoji}
            </span>
          )}
        </div>
        {since && !Number.isNaN(since.getTime()) && (
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">
            {P.collectingSince.replace('{date}', since.toLocaleDateString(tag, { month: 'long', year: 'numeric' }))}
          </p>
        )}
        {bio && <p className={cn('mt-3 max-w-2xl whitespace-pre-line leading-relaxed text-[var(--text-secondary)]', compact && 'text-sm')}>{bio}</p>}

        {favs.length > 0 && (
          <dl className={cn('mt-5 grid gap-x-6 gap-y-3', compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3')}>
            {favs.map((f) => (
              <div key={f.kind} className="min-w-0">
                <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">{P.fav[f.kind]}</dt>
                <dd className={cn('mt-0.5 line-clamp-2 break-words font-semibold text-[var(--text-primary)]', compact && 'text-sm')}>
                  {f.code ? (
                    <Link href={FAVORITE_HREF[f.kind](f.code)} className="hover:text-[var(--accent-text)] hover:underline">
                      {f.label}
                    </Link>
                  ) : (
                    f.label
                  )}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {stats && stats.length > 0 && (
          <dl className={cn('mt-6 grid gap-2.5', compact ? 'grid-cols-2' : stats.length >= 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3')}>
            {stats.map((s) => (
              <div key={s.label} className="rounded-2xl bg-[var(--bg-primary)] px-4 py-3">
                <dd className={cn('font-extrabold tabular-nums tracking-[-0.02em] text-[var(--text-primary)]', compact ? 'text-xl' : 'text-2xl sm:text-[28px]')}>
                  {typeof s.value === 'number' ? s.value.toLocaleString(tag) : s.value}
                </dd>
                <dt className="text-xs text-[var(--text-secondary)]">{s.label}</dt>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  )
}

export interface ShowcaseCollection {
  id: string
  name: string
  category?: string | null
  coverImage?: string | null
  totalItems: number
  ownedItems: number
  progress: number
  shareUrl?: string | null
  isShowcase?: boolean
}

/** Shelf of collections on a profile. Only shared collections can be opened by visitors. */
export function ShowcaseGrid({ collections, compact }: { collections: ShowcaseCollection[]; compact?: boolean }) {
  const { messages, locale } = useI18n()
  const P = messages.publicProfile
  const tag = locale === 'de' ? 'de-DE' : 'en-US'
  return (
    <div className={cn('grid gap-4', compact ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3')}>
      {collections.map((c) => {
        const body = (
          <>
            <div className={cn('relative w-full overflow-hidden bg-[var(--bg-tertiary)]', compact ? 'aspect-[16/11]' : 'aspect-[16/10]')}>
              {c.coverImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.coverImage} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-3xl font-extrabold text-[var(--text-muted)]">{initials(c.name)}</div>
              )}
              <div className="absolute left-3 top-3 flex gap-1.5">
                {c.isShowcase && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-color)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-ink)]">
                    <Star className="h-3 w-3" aria-hidden="true" /> {P.showcase}
                  </span>
                )}
                {!c.shareUrl && !compact && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-primary)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
                    <Lock className="h-3 w-3" aria-hidden="true" /> {P.notShared}
                  </span>
                )}
              </div>
            </div>
            <div className={cn(compact ? 'p-3' : 'p-4')}>
              <p className={cn('truncate font-bold text-[var(--text-primary)]', compact ? 'text-sm' : 'text-base')}>{c.name}</p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {P.ofTotal.replace('{n}', c.ownedItems.toLocaleString(tag)).replace('{total}', c.totalItems.toLocaleString(tag))}
                {c.category ? `, ${c.category}` : ''}
              </p>
              <div className="mt-3 flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--track-color)]">
                  <div className="h-full rounded-full bg-[var(--accent-color)]" style={{ width: `${c.progress}%` }} />
                </div>
                <span className="text-sm font-extrabold tabular-nums text-[var(--text-primary)]">{c.progress}%</span>
              </div>
            </div>
          </>
        )
        const cls = 'group block overflow-hidden rounded-[22px] bg-[var(--bg-secondary)] transition-colors'
        return c.shareUrl ? (
          <Link key={c.id} href={c.shareUrl} className={cn(cls, 'hover:bg-[var(--bg-tertiary)]')}>
            {body}
          </Link>
        ) : (
          <div key={c.id} className={cls}>
            {body}
          </div>
        )
      })}
    </div>
  )
}
