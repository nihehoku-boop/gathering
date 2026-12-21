'use client'

import AppShell from '@/components/AppShell'
import { PageHeader } from '@/components/ui/page-header'
import CommunityCollectionsList from '@/components/CommunityCollectionsList'
import { useI18n } from '@/lib/i18n/client'

export type InitialCommunityData = {
  collections: Array<{
    id: string
    name: string
    description: string | null
    category: string | null
    coverImage: string | null
    coverImageFit?: string | null
    tags: string
    items: Array<{ id: string; name: string; number: number | null }>
    _count?: { items: number; votes?: number }
    userId: string
    user: {
      id: string
      name: string | null
      image: string | null
      badge: string | null
      isVerified: boolean
    }
    createdAt: string
    upvotes?: number
    score?: number
    userVote?: 'upvote' | null
  }>
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasMore: boolean
  }
}

export default function CommunityPageClient({
  initialData,
}: {
  initialData: InitialCommunityData | null
}) {
  const Tm = useI18n().messages.misc
  return (
    <AppShell>
      <PageHeader eyebrow={Tm.exploreEyebrow} title={Tm.communityTitle} />
      <CommunityCollectionsList initialData={initialData} />
    </AppShell>
  )
}
