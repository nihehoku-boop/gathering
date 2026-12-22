import { collectionCardImage, loadCollectionCard, OG_SIZE } from '@/lib/og-card'

// The preview picture for a shared collection link: name, owner and progress
export const alt = 'Geteilte Sammlung auf Colletro'
export const size = OG_SIZE
export const contentType = 'image/png'
export const revalidate = 600

export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  return collectionCardImage(await loadCollectionCard((await params).token))
}
