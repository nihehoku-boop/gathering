import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { loadProfileCard } from '@/lib/og-card'

// Title and text for shared profile links; the picture comes from opengraph-image.tsx
export async function generateMetadata({ params }: { params: Promise<{ userId: string }> }): Promise<Metadata> {
  const { userId } = await params
  const card = await loadProfileCard(userId)
  if (!card) return { title: 'Profil nicht gefunden', robots: { index: false } }
  const title = `${card.name} sammelt auf Colletro`
  const description = card.private
    ? `${card.name} sammelt Disney-Comics auf Colletro.`
    : `${card.owned.toLocaleString('de-DE')} Comics in ${card.collections} ${card.collections === 1 ? 'Reihe' : 'Reihen'}${card.top[0] ? `, darunter ${card.top.map((t) => t.name).slice(0, 3).join(', ')}` : ''}.`
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `/profile/${userId}` },
    openGraph: { type: 'profile', title, description, url: `/profile/${userId}`, siteName: 'Colletro' },
    twitter: { card: 'summary_large_image', title, description },
  }
}

export default function ProfileLayout({ children }: { children: ReactNode }) {
  return children
}
