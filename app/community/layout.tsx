import type { Metadata } from 'next'
import { getLocale } from '@/lib/i18n/server'
import { getMessages } from '@/lib/i18n/messages'

export async function generateMetadata(): Promise<Metadata> {
  const M = getMessages(await getLocale()).misc
  return { title: M.communityTitle, description: M.communityMeta }
}

export default function CommunityLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
