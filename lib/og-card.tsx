import { ImageResponse } from 'next/og'
import type { ReactElement, ReactNode } from 'react'
import { DEFAULT_ACCENT } from '@/lib/accent'
import { prisma } from '@/lib/prisma'
import { normalizeProfileTheme } from '@/lib/profile-theme'

/**
 * Preview pictures for shared profile and collection links. Numbers and
 * progress only, no covers: the cover art is not ours to put into a new image.
 */

export const OG_SIZE = { width: 1200, height: 630 }

export const OG = {
  INK: '#1C1D22',
  BG: '#1E1F24',
  PANEL: '#272930',
  TRACK: '#353842',
  TEXT: '#F3F1EC',
  MUTED: '#B9B6AE',
  ACCENT: DEFAULT_ACCENT,
}

/** The duck mark from public/logo-mark.svg */
export const OG_MARK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="${OG.ACCENT}"/><g transform="translate(3.500 10.304) scale(0.09338)"><path d="M0,103.98v-7.52c14.66-16.99,33.67-29.94,55.34-37.23-1.41-6.97-1.04-14.07.25-21.23,1.44-7.93,4.22-15.23,9.13-21.59C76.73.85,96.41-3.07,114.92,2.23c6.14,1.76,11.62,4.38,17.38,7.05l14.87,6.9c8.63,4,17.26,7.32,26.34,10.18,11.01,3.45,14.63,2.22,25.21-.06,17.23-3.73,37.09-5.08,53.17,2.67,13.62,6.56,18.1,19.43,14.76,33.86-4.48,16.99-18.1,29.38-33.89,36.54l-.07,22.56c0,1.12-.99,1.8-2.15,1.81h-127.73c-1.31,0-2.23-.94-2.23-2.11v-18.6s-10.05-3.69-10.05-3.69c-6.02-2.58-11.6-5.66-16.69-9.73-20.87,8.44-35.33,25.4-47.07,43.9-.7,1.08-1.68,1.56-2.8,1.24-.85-.25-1.42-1.29-1.3-2.47.97-9.8,2.25-19.37,3.78-29.06L0,103.98Z" fill="${OG.INK}"/><path d="M262.87,62.91c-3.21,11.18-10.79,19.95-20.17,26.68-8.41,6.05-17.74,9.5-28.06,10.99-22.05,3.19-44.04,5.22-66.37,5.05-11.8-.09-23.15-.98-34.63-3.17-24.47-4.66-50.31-17.26-54.77-43.87-1.68-10.05-.53-20.23,3.08-29.81,5.56-14.76,18.11-23.75,33.89-25.01,16.21-1.3,28.45,5.87,42.7,12.45,11.58,5.35,23.08,10.17,35.23,14,6.76,2.14,13.17,2.49,20.08.84,16.23-3.86,33.98-6.32,50.08-1.37,9.19,2.83,16.65,7.78,19.23,17.37C264.58,52.29,264.39,57.61,262.87,62.91Z" fill="${OG.INK}"/></g></svg>`

const markSrc = `data:image/svg+xml,${encodeURIComponent(OG_MARK)}`

/**
 * A picture fetched for the card, as a data URL. Returns null on any failure
 * or when it is too big, so one broken avatar does not break the whole card.
 */
export async function inlineImage(url: string | null | undefined, origin: string): Promise<string | null> {
  if (!url) return null
  try {
    const abs = new URL(url, origin)
    if (abs.protocol !== 'https:' && abs.hostname !== 'localhost') return null
    const res = await fetch(abs, { signal: AbortSignal.timeout(3000) })
    const type = res.headers.get('content-type') ?? ''
    if (!res.ok || !/^image\/(png|jpe?g|webp|gif)/.test(type)) return null
    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.byteLength > 2_000_000) return null
    return `data:${type.split(';')[0]};base64,${buf.toString('base64')}`
  } catch {
    return null
  }
}

export function siteOrigin(): string {
  const url = process.env.NEXTAUTH_URL || 'https://colletro.com'
  return url.startsWith('http') ? url : `https://${url}`
}

/**
 * The site's own typefaces, fetched once per server. Google serves TTF to a
 * plain request, which is what the image renderer reads; without them the
 * card falls back to the built-in font.
 */
let fontsPromise: Promise<{ name: string; data: ArrayBuffer; weight: 500 | 800; style: 'normal' }[]> | null = null
function ogFonts() {
  fontsPromise ??= (async () => {
    try {
      const css = await (await fetch('https://fonts.googleapis.com/css2?family=Funnel+Display:wght@800&family=Funnel+Sans:wght@500', { signal: AbortSignal.timeout(3000) })).text()
      const urls = [...css.matchAll(/url\((https:[^)]+\.ttf)\)/g)].map((m) => m[1])
      if (urls.length < 2) return []
      const [display, sans] = await Promise.all(urls.slice(0, 2).map(async (u) => (await fetch(u, { signal: AbortSignal.timeout(3000) })).arrayBuffer()))
      return [
        { name: 'Funnel Display', data: display, weight: 800 as const, style: 'normal' as const },
        { name: 'Funnel Sans', data: sans, weight: 500 as const, style: 'normal' as const },
      ]
    } catch {
      fontsPromise = null
      return []
    }
  })()
  return fontsPromise
}

async function render(node: ReactNode) {
  const fonts = await ogFonts()
  return new ImageResponse(node as ReactElement, { ...OG_SIZE, fonts: fonts.length ? fonts : undefined })
}

const DISPLAY = '"Funnel Display", sans-serif'

const fmt = (n: number) => n.toLocaleString('de-DE')

function Frame({ children }: { children: ReactNode }) {
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: OG.BG, padding: '56px 72px', fontFamily: '"Funnel Sans", sans-serif', color: OG.TEXT }}>
      {children}
      <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={markSrc} width={48} height={48} alt="" />
          <div style={{ fontSize: 34, fontWeight: 800, fontFamily: DISPLAY, letterSpacing: -1 }}>Colletro</div>
        </div>
        <div style={{ display: 'flex', background: OG.ACCENT, color: OG.INK, fontSize: 24, fontWeight: 700, padding: '10px 24px', borderRadius: 999 }}>colletro.com</div>
      </div>
    </div>
  )
}

function Bar({ label, owned, total }: { label: string; owned: number; total: number }) {
  const pct = total ? Math.round((owned / total) * 100) : 0
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26 }}>
        <div style={{ display: 'flex', maxWidth: 440, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', color: OG.TEXT }}>{label}</div>
        <div style={{ display: 'flex', color: OG.MUTED }}>
          {`${fmt(owned)} / ${fmt(total)}`}
        </div>
      </div>
      <div style={{ display: 'flex', height: 14, borderRadius: 7, background: OG.TRACK }}>
        <div style={{ display: 'flex', width: `${Math.max(pct, owned ? 2 : 0)}%`, height: 14, borderRadius: 7, background: OG.ACCENT }} />
      </div>
    </div>
  )
}

function Avatar({ src, name, size }: { src: string | null; name: string; size: number }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} width={size} height={size} alt="" style={{ borderRadius: size, objectFit: 'cover' }} />
  }
  return (
    <div style={{ display: 'flex', width: size, height: size, borderRadius: size, background: OG.ACCENT, color: OG.INK, alignItems: 'center', justifyContent: 'center', fontSize: size * 0.45, fontWeight: 800 }}>
      {(name.trim()[0] || 'C').toUpperCase()}
    </div>
  )
}

type CollectionStat = { name: string; owned: number; total: number }

type StatRow = CollectionStat & { id: string }

async function collectionStats(userId: string): Promise<StatRow[]> {
  const [collections, totals, owned] = await Promise.all([
    prisma.collection.findMany({ where: { userId }, select: { id: true, name: true } }),
    prisma.item.groupBy({ by: ['collectionId'], where: { collection: { userId } }, _count: { id: true } }),
    prisma.item.groupBy({ by: ['collectionId'], where: { collection: { userId }, isOwned: true }, _count: { id: true } }),
  ])
  const totalMap = new Map<string, number>(totals.map((t: { collectionId: string; _count: { id: number } }) => [t.collectionId, t._count.id]))
  const ownedMap = new Map<string, number>(owned.map((t: { collectionId: string; _count: { id: number } }) => [t.collectionId, t._count.id]))
  return collections.map((c: { id: string; name: string }) => ({ id: c.id, name: c.name, owned: ownedMap.get(c.id) ?? 0, total: totalMap.get(c.id) ?? 0 }))
}

export type ProfileCardData =
  | { private: true; name: string }
  | { private: false; name: string; image: string | null; owned: number; collections: number; completed: number; top: CollectionStat[] }

export async function loadProfileCard(userId: string): Promise<ProfileCardData | null> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, image: true, isPrivate: true, profileTheme: true } })
  if (!user) return null
  const name = user.name || 'Sammler'
  if (user.isPrivate) return { private: true, name }
  const stats = await collectionStats(userId)
  const theme = normalizeProfileTheme(user.profileTheme)
  // The owner's showcase first, then the biggest shelves, as on the profile page
  const picked = theme.showcase.map((id) => stats.find((s) => s.id === id)).filter((s): s is (typeof stats)[number] => Boolean(s))
  const rest = stats.filter((s) => !theme.showcase.includes(s.id)).sort((a, b) => b.owned - a.owned)
  return {
    private: false,
    name,
    image: user.image,
    owned: stats.reduce((n, s) => n + s.owned, 0),
    collections: stats.length,
    completed: stats.filter((s) => s.total > 0 && s.owned === s.total).length,
    top: [...picked, ...rest].filter((s) => s.total > 0).slice(0, 4),
  }
}

export async function profileCardImage(data: ProfileCardData | null) {
  if (!data || data.private) {
    return render(
      (
        <Frame>
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 70 }}>
            <div style={{ fontSize: 68, fontWeight: 800, fontFamily: DISPLAY, letterSpacing: -2 }}>{data?.name ?? 'Colletro'}</div>
            <div style={{ marginTop: 20, fontSize: 32, color: OG.MUTED }}>sammelt Disney-Comics auf Colletro.</div>
          </div>
        </Frame>
      )
    )
  }
  const avatar = await inlineImage(data.image, siteOrigin())
  return render(
    (
      <Frame>
        <div style={{ display: 'flex', gap: 64, flex: 1 }}>
          <div style={{ display: 'flex', flexDirection: 'column', width: 430 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
              <Avatar src={avatar} name={data.name} size={96} />
              <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 300 }}>
                <div style={{ fontSize: 44, fontWeight: 800, fontFamily: DISPLAY, letterSpacing: -1, lineHeight: 1.1 }}>{data.name}</div>
                <div style={{ fontSize: 24, color: OG.MUTED, marginTop: 6 }}>Sammlung auf Colletro</div>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', marginTop: 52 }}>
              <div style={{ fontSize: 112, fontWeight: 800, fontFamily: DISPLAY, letterSpacing: -4, lineHeight: 1, color: OG.ACCENT }}>{fmt(data.owned)}</div>
              <div style={{ fontSize: 30, color: OG.TEXT, marginTop: 10 }}>{data.owned === 1 ? 'Comic in der Sammlung' : 'Comics in der Sammlung'}</div>
              <div style={{ fontSize: 24, color: OG.MUTED, marginTop: 8 }}>
                {`${data.collections === 1 ? '1 Reihe' : `${fmt(data.collections)} Reihen`}${data.completed ? ` · ${data.completed} komplett` : ''}`}
              </div>
            </div>
          </div>
          {data.top.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 30, flex: 1, background: OG.PANEL, borderRadius: 28, padding: '36px 40px', marginBottom: 36 }}>
              {data.top.map((c) => (
                <Bar key={c.name} label={c.name} owned={c.owned} total={c.total} />
              ))}
            </div>
          )}
        </div>
      </Frame>
    )
  )
}

export type CollectionCardData = { name: string; owner: string; ownerImage: string | null; owned: number; total: number }

export async function loadCollectionCard(token: string): Promise<CollectionCardData | null> {
  const c = await prisma.collection.findUnique({
    where: { shareToken: token, isPublic: true },
    select: { id: true, name: true, user: { select: { name: true, image: true } } },
  })
  if (!c) return null
  const [total, owned] = await Promise.all([
    prisma.item.count({ where: { collectionId: c.id } }),
    prisma.item.count({ where: { collectionId: c.id, isOwned: true } }),
  ])
  return { name: c.name, owner: c.user.name || 'Sammler', ownerImage: c.user.image, owned, total }
}

export async function collectionCardImage(data: CollectionCardData | null) {
  if (!data) return profileCardImage(null)
  const pct = data.total ? Math.round((data.owned / data.total) * 100) : 0
  const avatar = await inlineImage(data.ownerImage, siteOrigin())
  const missing = data.total - data.owned
  return render(
    (
      <Frame>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Avatar src={avatar} name={data.owner} size={56} />
          <div style={{ fontSize: 28, color: OG.MUTED }}>{`Sammlung von ${data.owner}`}</div>
        </div>
        <div style={{ display: 'flex', marginTop: 26, fontSize: 70, fontWeight: 800, fontFamily: DISPLAY, letterSpacing: -2, lineHeight: 1.05, maxWidth: 1050 }}>{data.name}</div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 28, marginTop: 40 }}>
          <div style={{ fontSize: 120, fontWeight: 800, fontFamily: DISPLAY, letterSpacing: -4, lineHeight: 0.9, color: OG.ACCENT }}>{`${pct}%`}</div>
          <div style={{ display: 'flex', flexDirection: 'column', paddingBottom: 6 }}>
            <div style={{ fontSize: 34 }}>{`${fmt(data.owned)} von ${fmt(data.total)} Ausgaben`}</div>
            <div style={{ fontSize: 26, color: OG.MUTED, marginTop: 6 }}>{missing ? `${fmt(missing)} fehlen noch` : 'Komplett!'}</div>
          </div>
        </div>
        <div style={{ display: 'flex', height: 22, borderRadius: 11, background: OG.TRACK, marginTop: 34, marginBottom: 40 }}>
          <div style={{ display: 'flex', width: `${Math.max(pct, data.owned ? 1 : 0)}%`, height: 22, borderRadius: 11, background: OG.ACCENT }} />
        </div>
      </Frame>
    )
  )
}
