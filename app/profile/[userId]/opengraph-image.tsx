import { loadProfileCard, OG_SIZE, profileCardImage } from '@/lib/og-card'

// The preview picture for a shared profile link: name, numbers and the top series
export const alt = 'Sammlung auf Colletro'
export const size = OG_SIZE
export const contentType = 'image/png'
export const revalidate = 600

export default async function Image({ params }: { params: Promise<{ userId: string }> }) {
  return profileCardImage(await loadProfileCard((await params).userId))
}
