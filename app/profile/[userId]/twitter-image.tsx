import { loadProfileCard, OG_SIZE, profileCardImage } from '@/lib/og-card'

export const alt = 'Sammlung auf Colletro'
export const size = OG_SIZE
export const contentType = 'image/png'
export const revalidate = 600

export default async function Image({ params }: { params: Promise<{ userId: string }> }) {
  return profileCardImage(await loadProfileCard((await params).userId))
}
