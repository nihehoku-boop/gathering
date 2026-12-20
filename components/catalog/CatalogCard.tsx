'use client'

import type { ReactNode } from 'react'
import Image from 'next/image'
import CategoryIcon from '@/components/icons/CategoryIcon'
import { parseTags, getTagColor } from '@/lib/tags'
import { cn } from '@/lib/utils'

/** Hosts whose images the Next optimiser cannot fetch. */
export function skipOptimization(src: string) {
  const s = src.toLowerCase()
  return s.startsWith('/ltbcover/') || s.includes('localhost') || s.includes('tcgdx') || s.includes('comicvine') || s.includes('tcgdex') || s.includes('ygoprodeck')
}

export interface CatalogCardProps {
  name: string
  description?: string | null
  category?: string | null
  coverImage?: string | null
  coverImageFit?: string | null
  previewImages?: string[]
  tags?: string
  itemCount: number
  /** A line under the title, e.g. the author */
  byline?: ReactNode
  /** Small marker on the cover, e.g. "In your collections" */
  badge?: ReactNode
  /** Buttons at the bottom of the card */
  footer: ReactNode
  onOpen?: () => void
  onTagClick?: (tag: string) => void
}

/** Card for a list someone else made: ready-made lists and community lists share it. */
export function CatalogCard({
  name,
  description,
  category,
  coverImage,
  coverImageFit,
  previewImages = [],
  tags,
  itemCount,
  byline,
  badge,
  footer,
  onOpen,
  onTagClick,
}: CatalogCardProps) {
  const tagList = tags ? parseTags(tags) : []
  return (
    <article
      onClick={onOpen}
      className={cn(
        'group flex flex-col overflow-hidden rounded-3xl bg-[var(--bg-secondary)] transition-colors hover:bg-[var(--bg-tertiary)]',
        onOpen && 'cursor-pointer'
      )}
    >
      <div className="relative">
        <CatalogCover name={name} coverImage={coverImage} coverImageFit={coverImageFit} previewImages={previewImages} />
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
          {category && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-primary)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]">
              <CategoryIcon category={category} className="h-3 w-3" />
              {category}
            </span>
          )}
          {badge}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h2 className="line-clamp-2 font-display text-[21px] font-bold leading-[1.15] tracking-[-0.02em] text-[var(--text-primary)]">{name}</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {itemCount.toLocaleString()} {itemCount === 1 ? 'item' : 'items'}
        </p>
        {byline && <div className="mt-3">{byline}</div>}
        {description && <p className="mt-3 line-clamp-2 text-sm text-[var(--text-secondary)]">{description}</p>}
        {tagList.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {tagList.slice(0, 3).map((tag) => {
              const colors = getTagColor(tag)
              const style = { backgroundColor: colors.bg, color: colors.text, borderColor: colors.border }
              return onTagClick ? (
                <button
                  key={tag}
                  type="button"
                  title={`Show lists tagged ${tag}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onTagClick(tag)
                  }}
                  className="rounded-md border px-2 py-0.5 text-xs"
                  style={style}
                >
                  {tag}
                </button>
              ) : (
                <span key={tag} className="rounded-md border px-2 py-0.5 text-xs" style={style}>
                  {tag}
                </span>
              )
            })}
            {tagList.length > 3 && <span className="px-1 py-0.5 text-xs text-[var(--text-muted)]">+{tagList.length - 3}</span>}
          </div>
        )}
        <div className="mt-auto flex items-center gap-2 pt-5" onClick={(e) => e.stopPropagation()}>
          {footer}
        </div>
      </div>
    </article>
  )
}

function CatalogCover({
  name,
  coverImage,
  coverImageFit,
  previewImages,
}: {
  name: string
  coverImage?: string | null
  coverImageFit?: string | null
  previewImages: string[]
}) {
  const sizes = '(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw'
  if (coverImage) {
    const contain = coverImageFit === 'contain'
    const unoptimized = skipOptimization(coverImage)
    return (
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--bg-tertiary)]">
        {contain && <Image src={coverImage} alt="" fill sizes={sizes} aria-hidden className="scale-125 object-cover opacity-40 blur-xl" unoptimized={unoptimized} />}
        <Image
          src={coverImage}
          alt=""
          fill
          sizes={sizes}
          className={cn('transition-transform duration-300 group-hover:scale-[1.03]', contain ? 'object-contain p-3' : 'object-cover')}
          unoptimized={unoptimized}
        />
      </div>
    )
  }
  if (previewImages.length > 0) {
    // A small fan of the first covers in the list
    return (
      <div className="flex aspect-[16/10] w-full items-end justify-center gap-2 overflow-hidden bg-[var(--bg-tertiary)] px-6 pt-6">
        {previewImages.slice(0, 4).map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={src + i}
            src={src}
            alt=""
            loading="lazy"
            className="aspect-[2/3] w-1/4 translate-y-3 rounded-lg object-cover shadow-lg transition-transform duration-300 group-hover:translate-y-1"
            style={{ transitionDelay: `${i * 30}ms` }}
          />
        ))}
      </div>
    )
  }
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('')
  return (
    <div className="flex aspect-[16/10] w-full items-center justify-center bg-[var(--bg-tertiary)]">
      <span className="font-display text-4xl font-extrabold tracking-[-0.04em] text-[var(--text-muted)]">{initials}</span>
    </div>
  )
}

/** Category pills with counts, horizontally scrollable on small screens. */
export function CategoryChips({
  categories,
  value,
  onChange,
}: {
  categories: Array<{ name: string; count: number }>
  value: string
  onChange: (value: string) => void
}) {
  if (categories.length <= 1) return null
  const chip = (active: boolean) =>
    cn(
      'h-9 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-sm font-medium transition-colors',
      active
        ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-primary)]'
        : 'border-[var(--border-color)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]'
    )
  return (
    <div role="group" aria-label="Category" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
      <button type="button" aria-pressed={!value} onClick={() => onChange('')} className={chip(!value)}>
        All
      </button>
      {categories.map(({ name, count }) => {
        const active = value.toLowerCase() === name.toLowerCase()
        return (
          <button key={name} type="button" aria-pressed={active} onClick={() => onChange(active ? '' : name)} className={chip(active)}>
            {name} <span className={active ? 'opacity-70' : 'text-[var(--text-muted)]'}>{count}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Native select styled like the other pills: keyboard and screen readers work for free. */
export function SortSelect<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (value: T) => void
  options: Array<{ value: T; label: string }>
}) {
  return (
    <label className="flex h-10 items-center rounded-full border border-[var(--border-color)] pl-4 pr-2 text-sm hover:border-[var(--border-hover)]">
      <span className="sr-only">Sort</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="h-full cursor-pointer bg-transparent pr-1 font-medium text-[var(--text-primary)] focus:outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}
