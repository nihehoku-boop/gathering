import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { loadCollectionCard } from '@/lib/og-card'

// Title and text for shared collection links; the picture comes from opengraph-image.tsx
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const card = await loadCollectionCard((await params).token)
  // Shared by link only, so search engines leave these out
  if (!card) return { title: 'Sammlung nicht gefunden', robots: { index: false } }
  const pct = card.total ? Math.round((card.owned / card.total) * 100) : 0
  // German genitive: "Nicos", but "Klaus’"
  const owner = /[sßxz]$/i.test(card.owner) ? `${card.owner}’` : `${card.owner}s`
  const title = `${card.name}: ${owner} Sammlung`
  const description = `${card.owned.toLocaleString('de-DE')} von ${card.total.toLocaleString('de-DE')} Ausgaben (${pct} %). Auf Colletro verwaltet.`
  return {
    title: { absolute: `${title} | Colletro` },
    description,
    robots: { index: false },
    openGraph: { type: 'website', title, description, siteName: 'Colletro' },
    twitter: { card: 'summary_large_image', title, description },
  }
}

export default function SharedCollectionLayout({ children }: { children: ReactNode }) {
  return children
}
