'use client'

import { useI18n } from '@/lib/i18n/client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { Camera, Check, Crop, ExternalLink, Globe, ImagePlus, Lock, Star, Trash2, X } from 'lucide-react'
import AppShell from '@/components/AppShell'
import { PageHeader } from '@/components/ui/page-header'
import { Segmented, SettingRow, SettingsSection, Switch, btn } from '@/components/ui/controls'
import { ProfileHero, ShowcaseGrid, type ShowcaseCollection } from '@/components/profile/ProfileHero'
import { useToast } from '@/components/Toaster'
import { ACHIEVEMENTS, currentAchievements, localDescription, localName } from '@/lib/achievements'
import { BASIC_BADGES } from '@/lib/badges'
import { BACKDROPS, FAVORITE_KINDS, MAX_SHOWCASE, normalizeProfileTheme, type Favorite, type FavoriteKind, type ProfileTheme } from '@/lib/profile-theme'
import ImageCropper, { AVATAR_CROP, BANNER_CROP } from '@/components/profile/ImageCropper'
import FavoritePicker from '@/components/profile/FavoritePicker'
import { cn } from '@/lib/utils'
import BackLink from '@/components/ui/BackLink'

const NAME_MAX = 50
const BIO_MAX = 300
const UPLOAD_MAX_MB = 10

const fieldClass =
  'w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-hover)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--accent-color)_45%,transparent)]'

interface Draft {
  name: string
  bio: string
  image: string
  bannerImage: string
  badge: string
  isPrivate: boolean
  theme: ProfileTheme
}

interface CollectionOption extends ShowcaseCollection {}

const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const

async function uploadImage(file: Blob, name: string): Promise<string> {
  const form = new FormData()
  form.append('file', file, name)
  const res = await fetch('/api/upload', { method: 'POST', body: form })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.url) throw new Error(data.error || 'The upload did not work. Please try again.')
  return data.url as string
}

export default function ProfileEditorPage() {
  const E = useI18n().messages.profileEditor
  const { locale } = useI18n()
  const router = useRouter()
  const { data: session, status, update } = useSession()
  const toast = useToast()

  const [saved, setSaved] = useState<Draft | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [unlocked, setUnlocked] = useState<string[]>([])
  const [collections, setCollections] = useState<CollectionOption[]>([])
  const [memberSince, setMemberSince] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState<'image' | 'bannerImage' | null>(null)
  const [badgeFilter, setBadgeFilter] = useState<'all' | 'unlocked'>('all')
  const avatarInput = useRef<HTMLInputElement>(null)
  const bannerInput = useRef<HTMLInputElement>(null)
  // Picture waiting in the crop dialog
  const [cropping, setCropping] = useState<{ field: 'image' | 'bannerImage'; src: string; type?: string; local: boolean } | null>(null)

  const load = useCallback(async () => {
    setLoadError(false)
    try {
      const [profileRes, achievementsRes, collectionsRes] = await Promise.all([
        fetch('/api/user/profile'),
        fetch('/api/user/achievements'),
        fetch('/api/collections'),
      ])
      if (!profileRes.ok) throw new Error()
      const p = await profileRes.json()
      const next: Draft = {
        name: p.name || '',
        bio: p.bio || '',
        image: p.image || '',
        bannerImage: p.bannerImage || '',
        badge: p.badge || '',
        isPrivate: Boolean(p.isPrivate),
        theme: normalizeProfileTheme(p.profileTheme),
      }
      setSaved(next)
      setDraft(next)
      if (p.createdAt) setMemberSince(p.createdAt)
      if (achievementsRes.ok) {
        const a = await achievementsRes.json()
        setUnlocked(Array.isArray(a.achievements) ? a.achievements : [])
      }
      if (collectionsRes.ok) {
        const list = await collectionsRes.json()
        if (Array.isArray(list)) {
          setCollections(
            list.map((c: any) => {
              const totalItems = c._count?.items || 0
              const ownedItems = c.ownedCount || 0
              return {
                id: c.id,
                name: c.name,
                category: c.category,
                coverImage: c.coverImage,
                totalItems,
                ownedItems,
                progress: totalItems > 0 ? Math.round((ownedItems / totalItems) * 100) : 0,
              }
            })
          )
        }
      }
    } catch {
      setLoadError(true)
    }
  }, [])

  // Load once per signed-in user; session refreshes after saving must not reset the form
  const userId = session?.user?.id
  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/auth/signin?callbackUrl=/profile')
  }, [status, router])
  useEffect(() => {
    if (userId) load()
  }, [userId, load])

  const dirty = useMemo(() => Boolean(draft && saved && JSON.stringify(draft) !== JSON.stringify(saved)), [draft, saved])

  // Ask before leaving with unsaved changes
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => (d ? { ...d, [key]: value } : d))
  const setTheme = (patch: Partial<ProfileTheme>) => setDraft((d) => (d ? { ...d, theme: { ...d.theme, ...patch } } : d))

  // A picked file opens the crop dialog first; the cropped result is what gets uploaded
  const onPickFile = (field: 'image' | 'bannerImage', file?: File | null) => {
    if (avatarInput.current) avatarInput.current.value = ''
    if (bannerInput.current) bannerInput.current.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) return toast.error(E.notImage)
    if (file.size > UPLOAD_MAX_MB * 1024 * 1024) return toast.error(E.tooBig.replace('{n}', String(UPLOAD_MAX_MB)))
    setCropping({ field, src: URL.createObjectURL(file), type: file.type, local: true })
  }
  const closeCrop = useCallback(() => {
    setCropping((c) => {
      if (c?.local) URL.revokeObjectURL(c.src)
      return null
    })
  }, [])
  const onCropped = async (blob: Blob) => {
    if (!cropping) return
    const field = cropping.field
    closeCrop()
    setUploading(field)
    try {
      const url = await uploadImage(blob, blob.type === 'image/png' ? 'picture.png' : 'picture.jpg')
      set(field, url)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : E.uploadFailed)
    } finally {
      setUploading(null)
    }
  }
  const setFavorite = (kind: FavoriteKind, value: Favorite | undefined) =>
    setDraft((d) => {
      if (!d) return d
      const favorites = { ...d.theme.favorites }
      if (value) favorites[kind] = value
      else delete favorites[kind]
      return { ...d, theme: { ...d.theme, favorites } }
    })

  const toggleShowcase = (id: string) => {
    if (!draft) return
    const has = draft.theme.showcase.includes(id)
    if (!has && draft.theme.showcase.length >= MAX_SHOWCASE) {
      toast.error(E.showcaseFull.replace('{n}', String(MAX_SHOWCASE)))
      return
    }
    setTheme({ showcase: has ? draft.theme.showcase.filter((x) => x !== id) : [...draft.theme.showcase, id] })
  }

  const save = async () => {
    if (!draft) return
    setSaving(true)
    try {
      const res = await fetch('/api/user/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: draft.name.trim() || null,
          bio: draft.bio.trim() || null,
          profileImage: draft.image || null,
          bannerImage: draft.bannerImage || null,
          badge: draft.badge || null,
          isPrivate: draft.isPrivate,
          profileTheme: draft.theme,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || data.message || E.notSaved)
      const next: Draft = {
        name: data.name || '',
        bio: data.bio || '',
        image: data.image || '',
        bannerImage: data.bannerImage || '',
        badge: data.badge || '',
        isPrivate: Boolean(data.isPrivate),
        theme: normalizeProfileTheme(data.profileTheme),
      }
      setSaved(next)
      setDraft(next)
      await update() // the session reloads name, picture and badge from the database
      window.dispatchEvent(new CustomEvent('profile-updated'))
      toast.success(E.saved)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : E.notSaved)
    } finally {
      setSaving(false)
    }
  }

  // Badges: basic ones are always open; achievement badges need the achievement
  const badges = useMemo(() => {
    const basic = BASIC_BADGES.map((b) => ({ id: b.id, emoji: b.emoji, name: E[b.id as keyof typeof E] ?? b.name, hint: E.free, locked: false, rarity: 'common' as const }))
    const earned = ACHIEVEMENTS.map((a) => ({
      id: `achievement_${a.id}`,
      emoji: a.badge,
      name: localName(a, locale),
      hint: localDescription(a, locale),
      locked: !unlocked.includes(a.id),
      rarity: a.rarity,
    })).sort((a, b) => Number(a.locked) - Number(b.locked) || RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity))
    return { basic, earned }
  }, [unlocked, locale, E])
  const earnedCount = badges.earned.filter((b) => !b.locked).length
  const shownEarned = badgeFilter === 'unlocked' ? badges.earned.filter((b) => !b.locked) : badges.earned

  // Preview numbers, the same ones the public profile shows
  const preview = useMemo(() => {
    const owned = collections.reduce((s, c) => s + c.ownedItems, 0)
    const completed = collections.filter((c) => c.totalItems > 0 && c.progress === 100).length
    const picked = (draft?.theme.showcase || []).map((id) => collections.find((c) => c.id === id)).filter((c): c is CollectionOption => Boolean(c))
    const rest = collections.filter((c) => !draft?.theme.showcase.includes(c.id)).sort((a, b) => b.ownedItems - a.ownedItems)
    const shelf = [...picked, ...rest].slice(0, 4).map((c) => ({ ...c, isShowcase: draft?.theme.showcase.includes(c.id) }))
    return {
      stats: [
        { label: E.collections, value: collections.length },
        { label: E.owned, value: owned },
        { label: E.completed, value: completed },
        { label: E.achievements, value: currentAchievements(unlocked).length },
      ],
      shelf,
    }
  }, [collections, draft, unlocked])

  const displayName = draft?.name.trim() || E.collector
  const publicUrl = session?.user?.id ? `/profile/${session.user.id}` : null

  return (
    <AppShell>
      <BackLink />
      <PageHeader
        title={E.title}
        description={E.lead}
        actions={
          publicUrl && (
            <Link href={publicUrl} className={btn.ghost}>
              <ExternalLink className="h-4 w-4" aria-hidden="true" /> {E.viewPublic}
            </Link>
          )
        }
      />

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] bg-[var(--bg-secondary)] px-5 py-4">
          <p className="text-sm text-[var(--text-secondary)]">{E.loadFailed}</p>
          <button type="button" className={btn.ghost} onClick={load}>
            {E.retry}
          </button>
        </div>
      )}

      {!draft && !loadError && (
        <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_420px]" aria-hidden="true">
          <div className="space-y-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-44 animate-pulse rounded-[22px] bg-[var(--bg-secondary)]" />
            ))}
          </div>
          <div className="hidden h-[520px] animate-pulse rounded-[26px] bg-[var(--bg-secondary)] xl:block" />
        </div>
      )}

      {draft && (
        <div className="grid gap-10 pb-24 xl:grid-cols-[minmax(0,1fr)_420px]">
          <div className="min-w-0 space-y-10">
            <SettingsSection id="basics" title={E.about}>
              <SettingRow title={E.picture} help={E.pictureHint}>
                <div className="flex items-center gap-3">
                  <div className="h-16 w-16 overflow-hidden rounded-full bg-[var(--bg-tertiary)]">
                    {draft.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={draft.image} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[var(--accent-color)] text-xl font-extrabold text-[var(--accent-ink)]">
                        {displayName[0]?.toUpperCase()}
                      </div>
                    )}
                  </div>
                  <input ref={avatarInput} type="file" accept="image/*" className="hidden" onChange={(e) => onPickFile('image', e.target.files?.[0])} />
                  <button type="button" className={btn.ghost} disabled={uploading === 'image'} onClick={() => avatarInput.current?.click()}>
                    <Camera className="h-4 w-4" aria-hidden="true" /> {uploading === 'image' ? E.uploading : draft.image ? E.changeImg : E.uploadImg}
                  </button>
                  {draft.image && (
                    <button type="button" className={btn.icon} aria-label={E.crop.adjust} title={E.crop.adjust} onClick={() => setCropping({ field: 'image', src: draft.image, local: false })}>
                      <Crop className="h-4 w-4" />
                    </button>
                  )}
                  {draft.image && (
                    <button type="button" className={btn.icon} aria-label={E.removePicture} onClick={() => set('image', '')}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </SettingRow>
              <SettingRow title={E.displayName} help={E.displayNameHint} stack>
                <div>
                  <input
                    value={draft.name}
                    maxLength={NAME_MAX}
                    onChange={(e) => set('name', e.target.value)}
                    placeholder={E.displayNamePlaceholder}
                    aria-label={E.displayName}
                    className={cn(fieldClass, 'h-11')}
                  />
                  <p className="mt-1.5 text-right text-xs tabular-nums text-[var(--text-muted)]">
                    {draft.name.length}/{NAME_MAX}
                  </p>
                </div>
              </SettingRow>
              <SettingRow title={E.bio} help={E.bioHint} stack>
                <div>
                  <textarea
                    value={draft.bio}
                    maxLength={BIO_MAX}
                    rows={4}
                    onChange={(e) => set('bio', e.target.value)}
                    placeholder={E.bioPlaceholder}
                    aria-label={E.bio}
                    className={cn(fieldClass, 'resize-y py-2.5 leading-relaxed')}
                  />
                  <p className={cn('mt-1.5 text-right text-xs tabular-nums', draft.bio.length > BIO_MAX - 20 ? 'text-[var(--warning-color)]' : 'text-[var(--text-muted)]')}>
                    {draft.bio.length}/{BIO_MAX}
                  </p>
                </div>
              </SettingRow>
            </SettingsSection>

            <SettingsSection id="favorites" title={E.fav.title} description={E.fav.lead}>
              {FAVORITE_KINDS.map((kind) => (
                <SettingRow key={kind} title={E.fav[kind]} stack>
                  <FavoritePicker
                    kind={kind}
                    label={E.fav[kind]}
                    placeholder={E.fav[`${kind}Placeholder`]}
                    value={draft.theme.favorites[kind]}
                    onChange={(v) => setFavorite(kind, v)}
                  />
                </SettingRow>
              ))}
            </SettingsSection>

            <SettingsSection id="look" title={E.look} description={E.lookHint}>
              <SettingRow title={E.banner} help={E.bannerHint} stack>
                <div className="flex flex-wrap items-center gap-3">
                  <div
                    className="h-16 w-40 overflow-hidden rounded-xl bg-[var(--bg-tertiary)] bg-cover bg-center"
                    style={draft.bannerImage ? { backgroundImage: `url(${JSON.stringify(draft.bannerImage)})` } : undefined}
                    aria-hidden="true"
                  />
                  <input ref={bannerInput} type="file" accept="image/*" className="hidden" onChange={(e) => onPickFile('bannerImage', e.target.files?.[0])} />
                  <button type="button" className={btn.ghost} disabled={uploading === 'bannerImage'} onClick={() => bannerInput.current?.click()}>
                    <ImagePlus className="h-4 w-4" aria-hidden="true" /> {uploading === 'bannerImage' ? E.uploading : draft.bannerImage ? E.changeBanner : E.uploadBanner}
                  </button>
                  {draft.bannerImage && (
                    <button type="button" className={btn.icon} aria-label={E.crop.adjust} title={E.crop.adjust} onClick={() => setCropping({ field: 'bannerImage', src: draft.bannerImage, local: false })}>
                      <Crop className="h-4 w-4" />
                    </button>
                  )}
                  {draft.bannerImage && (
                    <button type="button" className={btn.ghost} onClick={() => set('bannerImage', '')}>
                      <X className="h-4 w-4" aria-hidden="true" /> {E.useBackdrop}
                    </button>
                  )}
                </div>
              </SettingRow>
              <SettingRow title={E.backdrop} help={draft.bannerImage ? E.backdropHintBanner : E.backdropHint} stack>
                <div role="radiogroup" aria-label={E.backdrop} className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                  {BACKDROPS.map((b) => {
                    const selected = draft.theme.backdrop === b.id
                    return (
                      <button
                        key={b.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setTheme({ backdrop: b.id })}
                        className={cn(
                          'group overflow-hidden rounded-2xl text-left ring-offset-2 ring-offset-[var(--bg-secondary)] transition',
                          selected ? 'ring-2 ring-[var(--text-primary)]' : 'hover:ring-2 hover:ring-[var(--border-hover)]'
                        )}
                      >
                        <span className="flex h-14 items-end justify-end p-1.5" style={{ background: b.css }}>
                          {selected && (
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bg-primary)]">
                              <Check className="h-3.5 w-3.5 text-[var(--text-primary)]" aria-hidden="true" />
                            </span>
                          )}
                        </span>
                        <span className="block bg-[var(--bg-primary)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]">{(E[`bd_${b.id}` as keyof typeof E] as string | undefined) ?? b.name}</span>
                      </button>
                    )
                  })}
                </div>
              </SettingRow>
              <SettingRow title={E.showStats} help={E.showStatsHint}>
                <Switch label={E.showStats} checked={draft.theme.showStats} onChange={(v) => setTheme({ showStats: v })} />
              </SettingRow>
            </SettingsSection>

            <SettingsSection
              id="badge"
              title={E.badge}
              description={E.badgeHint.replace('{n}', String(earnedCount)).replace('{total}', String(badges.earned.length))}
            >
              <div className="space-y-5 px-5 py-5 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => set('badge', '')}
                    className={cn(btn.ghost, !draft.badge && 'border-[var(--text-primary)]')}
                    aria-pressed={!draft.badge}
                  >
                    {E.noBadge}
                  </button>
                  <Segmented
                    label={E.badgeFilter}
                    value={badgeFilter}
                    onChange={setBadgeFilter}
                    options={[
                      { value: 'all', label: E.all },
                      { value: 'unlocked', label: E.unlocked },
                    ]}
                  />
                </div>
                {[{ title: E.everyone, list: badges.basic }, { title: E.fromAchievements, list: shownEarned }].map((group) => (
                  <div key={group.title}>
                    <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">{group.title}</h3>
                    {group.list.length === 0 ? (
                      <p className="text-sm text-[var(--text-secondary)]">
                        {E.noneYet} <Link href="/achievements" className="font-medium text-[var(--accent-text)] hover:underline">{E.howToEarn}</Link>
                      </p>
                    ) : (
                      <div className="grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-10">
                        {group.list.map((b) => {
                          const selected = draft.badge === b.id
                          return (
                            <button
                              key={b.id}
                              type="button"
                              disabled={b.locked}
                              onClick={() => set('badge', b.id)}
                              aria-pressed={selected}
                              aria-label={`${b.name}${b.locked ? E.lockedSuffix : ''}`}
                              title={b.locked ? `${E.lockedPrefix}${b.hint}` : `${b.name}: ${b.hint}`}
                              className={cn(
                                'relative flex aspect-square items-center justify-center rounded-2xl text-2xl transition',
                                selected ? 'bg-[var(--accent-color)] ring-2 ring-[var(--accent-color)] ring-offset-2 ring-offset-[var(--bg-secondary)]' : 'bg-[var(--bg-primary)] hover:bg-[var(--bg-tertiary)]',
                                b.locked && 'cursor-not-allowed opacity-35 grayscale hover:bg-[var(--bg-primary)]'
                              )}
                            >
                              <span aria-hidden="true">{b.emoji}</span>
                              {b.locked && <Lock className="absolute bottom-1 right-1 h-3 w-3 text-[var(--text-muted)]" aria-hidden="true" />}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </SettingsSection>

            <SettingsSection
              id="showcase"
              title={E.showcase}
              description={E.showcaseHint.replace('{n}', String(MAX_SHOWCASE))}
            >
              {collections.length === 0 ? (
                <SettingRow title={E.noCollections} help={E.noCollectionsHint} />
              ) : (
                <ul className="max-h-[420px] divide-y divide-[var(--border-color)] overflow-y-auto">
                  {[...collections]
                    .sort((a, b) => {
                      const ia = draft.theme.showcase.indexOf(a.id)
                      const ib = draft.theme.showcase.indexOf(b.id)
                      if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
                      return a.name.localeCompare(b.name)
                    })
                    .map((c) => {
                      const position = draft.theme.showcase.indexOf(c.id)
                      const picked = position !== -1
                      return (
                        <li key={c.id}>
                          <button
                            type="button"
                            onClick={() => toggleShowcase(c.id)}
                            aria-pressed={picked}
                            className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-[var(--bg-tertiary)] sm:px-6"
                          >
                            <span className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-[var(--bg-tertiary)]">
                              {c.coverImage && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={c.coverImage} alt="" className="h-full w-full object-cover" />
                              )}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-semibold text-[var(--text-primary)]">{c.name}</span>
                              <span className="block text-xs text-[var(--text-muted)]">
                                {E.ownedOf.replace('{owned}', String(c.ownedItems)).replace('{total}', String(c.totalItems)).replace('{p}', String(c.progress))}
                              </span>
                            </span>
                            <span
                              className={cn(
                                'flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-sm font-bold',
                                picked ? 'bg-[var(--accent-color)] text-[var(--accent-ink)]' : 'border border-[var(--border-hover)] text-[var(--text-muted)]'
                              )}
                            >
                              {picked ? position + 1 : <Star className="h-3.5 w-3.5" aria-hidden="true" />}
                            </span>
                          </button>
                        </li>
                      )
                    })}
                </ul>
              )}
              <div className="px-5 py-3 text-xs text-[var(--text-muted)] sm:px-6">
                {E.visitorsHint}
              </div>
            </SettingsSection>

            <SettingsSection id="visibility" title={E.who}>
              <SettingRow
                title={E.visibility}
                help={
                  draft.isPrivate
                    ? E.privateHint
                    : E.publicHint
                }
              >
                <Segmented
                  label={E.visibility}
                  value={draft.isPrivate ? 'private' : 'public'}
                  onChange={(v) => set('isPrivate', v === 'private')}
                  options={[
                    { value: 'public', label: <span className="inline-flex items-center gap-1.5"><Globe className="h-4 w-4" aria-hidden="true" /> {E.public}</span> },
                    { value: 'private', label: <span className="inline-flex items-center gap-1.5"><Lock className="h-4 w-4" aria-hidden="true" /> {E.private}</span> },
                  ]}
                />
              </SettingRow>
            </SettingsSection>
          </div>

          <aside className="min-w-0" aria-label={E.preview}>
            <div className="space-y-4 xl:sticky xl:top-28">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">{E.preview}</h2>
                {draft.isPrivate && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-secondary)] px-2.5 py-1 text-xs text-[var(--text-secondary)]">
                    <Lock className="h-3 w-3" aria-hidden="true" /> Only you see this
                  </span>
                )}
              </div>
              <div className={cn('space-y-4 transition-opacity', draft.isPrivate && 'opacity-60')}>
                <ProfileHero
                  compact
                  name={displayName}
                  image={draft.image}
                  badge={draft.badge}
                  isVerified={Boolean(session?.user?.isVerified)}
                  bio={draft.bio.trim() || null}
                  bannerImage={draft.bannerImage}
                  backdrop={draft.theme.backdrop}
                  memberSince={memberSince}
                  favorites={draft.theme.favorites}
                  stats={draft.theme.showStats ? preview.stats : undefined}
                />
                {preview.shelf.length > 0 && <ShowcaseGrid compact collections={preview.shelf} />}
              </div>
            </div>
          </aside>
        </div>
      )}

      {cropping && (
        <ImageCropper
          src={cropping.src}
          type={cropping.type}
          shape={cropping.field === 'image' ? AVATAR_CROP : BANNER_CROP}
          title={cropping.field === 'image' ? E.crop.avatarTitle : E.crop.bannerTitle}
          onCancel={closeCrop}
          onDone={onCropped}
        />
      )}

      {/* Save bar, shown only with unsaved changes */}
      <div
        className={cn(
          'fixed inset-x-0 z-40 px-4 pb-4 transition-transform duration-200 lg:left-64',
          dirty ? 'translate-y-0' : 'pointer-events-none translate-y-[calc(100%+var(--bottom-nav-h,0px)+1rem)]'
        )}
        style={{ bottom: 'var(--bottom-nav-h, 0px)' }}
        aria-hidden={!dirty}
      >
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 rounded-full bg-[var(--bg-tertiary)] py-2 pl-5 pr-2 shadow-2xl ring-1 ring-[var(--border-hover)]">
          <p className="text-sm font-medium text-[var(--text-primary)]">{E.unsaved}</p>
          <div className="flex items-center gap-2">
            <button type="button" className={btn.ghost} disabled={saving} onClick={() => saved && setDraft(saved)} tabIndex={dirty ? 0 : -1}>
              {E.discard}
            </button>
            <button type="button" className={btn.primary} disabled={saving || Boolean(uploading)} onClick={save} tabIndex={dirty ? 0 : -1}>
              {saving ? E.saving : E.save}
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  )
}

