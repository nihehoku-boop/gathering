import Image from 'next/image'
import { comicVineSize, skipOptimization } from '@/lib/image-hosts'

/**
 * Columns of covers that drift slowly up and down. Each column holds its
 * covers twice, so moving it by half its height loops without a jump.
 */
export default function CoverDrift({
  images,
  columns = 4,
  className = '',
  imageClassName = '',
  coverWidth = 160,
}: {
  images: string[]
  columns?: number
  className?: string
  imageClassName?: string
  coverWidth?: number
}) {
  if (images.length === 0) return null
  // The wall is a dimmed, grey background: Comic Vine's smallest scaled size is plenty and saves megabytes
  images = images.map((src) => comicVineSize(src, 'scale_avatar'))
  const perColumn = Math.max(4, Math.ceil(images.length / columns))
  const cols = Array.from({ length: columns }, (_, c) => {
    const list = Array.from({ length: perColumn }, (_, i) => images[(c * perColumn + i * 3 + c) % images.length])
    return [...list, ...list]
  })
  return (
    <div className={`flex gap-3 overflow-hidden ${className}`} aria-hidden="true">
      {cols.map((list, c) => (
        <div
          key={c}
          className={`cover-drift flex min-w-0 flex-1 flex-col gap-3 ${c % 2 ? 'cover-drift-reverse' : ''}`}
          style={{ ['--drift-duration' as string]: `${70 + c * 13}s`, marginTop: c % 2 ? `-${coverWidth / 2}px` : undefined }}
        >
          {list.map((src, i) => (
            <div key={i} className="relative aspect-[2/3] w-full shrink-0 overflow-hidden rounded-lg bg-[var(--bg-tertiary)]">
              <Image src={src} alt="" fill sizes={`${coverWidth}px`} className={`object-cover ${imageClassName}`} unoptimized={skipOptimization(src)} />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
