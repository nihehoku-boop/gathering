'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Minus, Plus, RotateCcw } from 'lucide-react'
import { useI18n } from '@/lib/i18n/client'
import { btn } from '@/components/ui/controls'
import { cn } from '@/lib/utils'

export interface CropShape {
  /** width / height of the result */
  aspect: number
  /** pixel width of the result */
  outputWidth: number
  round?: boolean
  /** Part of the width a phone shows (banner), drawn as guides */
  narrowShare?: number
}

export const AVATAR_CROP: CropShape = { aspect: 1, outputWidth: 512, round: true }
export const BANNER_CROP: CropShape = { aspect: 4, outputWidth: 1600, narrowShare: 0.62 }

const MAX_ZOOM = 4

interface Props {
  /** Object URL or https URL of the picture */
  src: string
  shape: CropShape
  title: string
  /** Original file type, so PNGs keep their transparency */
  type?: string
  onCancel: () => void
  onDone: (blob: Blob) => void
}

/** Drag to move, slider or wheel to zoom. The frame is always filled, so there are no empty edges. */
export default function ImageCropper({ src, shape, title, type, onCancel, onDone }: Props) {
  const C = useI18n().messages.profileEditor.crop
  const frameRef = useRef<HTMLDivElement>(null)
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [failed, setFailed] = useState(false)
  const [frameW, setFrameW] = useState(0)
  const [zoom, setZoom] = useState(1)
  // Centre of the frame, in image pixels
  const [center, setCenter] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [busy, setBusy] = useState(false)
  const drag = useRef<{ id: number; x: number; y: number; cx: number; cy: number } | null>(null)

  useEffect(() => {
    const el = new Image()
    if (/^https?:/.test(src)) el.crossOrigin = 'anonymous'
    el.onload = () => {
      setImg(el)
      setCenter({ x: el.naturalWidth / 2, y: el.naturalHeight / 2 })
    }
    el.onerror = () => setFailed(true)
    el.src = src
  }, [src])

  useLayoutEffect(() => {
    const el = frameRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setFrameW(el.clientWidth))
    ro.observe(el)
    setFrameW(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  const frameH = frameW / shape.aspect
  const baseScale = img ? Math.max(frameW / img.naturalWidth, frameH / img.naturalHeight) : 1
  const scale = baseScale * zoom

  const clamp = useCallback(
    (c: { x: number; y: number }, s: number) => {
      if (!img) return c
      const halfW = frameW / 2 / s
      const halfH = frameH / 2 / s
      return {
        x: Math.min(img.naturalWidth - halfW, Math.max(halfW, c.x)),
        y: Math.min(img.naturalHeight - halfH, Math.max(halfH, c.y)),
      }
    },
    [img, frameW, frameH]
  )
  const shown = clamp(center, scale)

  const setZoomKeep = (z: number) => {
    const next = Math.min(MAX_ZOOM, Math.max(1, z))
    setZoom(next)
    setCenter((c) => clamp(c, baseScale * next))
  }

  // Escape closes; the page behind does not scroll
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [onCancel])

  // Wheel zoom needs a non-passive listener
  useEffect(() => {
    const el = frameRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      setZoom((z) => {
        const next = Math.min(MAX_ZOOM, Math.max(1, z * Math.exp(-e.deltaY / 400)))
        setCenter((c) => clamp(c, baseScale * next))
        return next
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [clamp, baseScale])

  const onPointerDown = (e: React.PointerEvent) => {
    if (!img) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: shown.x, cy: shown.y }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    setCenter(clamp({ x: d.cx - (e.clientX - d.x) / scale, y: d.cy - (e.clientY - d.y) / scale }, scale))
  }
  const onPointerUp = (e: React.PointerEvent) => {
    if (drag.current?.id === e.pointerId) drag.current = null
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = 20 / scale
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    if (moves[e.key]) {
      e.preventDefault()
      setCenter(clamp({ x: shown.x + moves[e.key][0], y: shown.y + moves[e.key][1] }, scale))
    } else if (e.key === '+' || e.key === '=') setZoomKeep(zoom * 1.15)
    else if (e.key === '-') setZoomKeep(zoom / 1.15)
  }

  const reset = () => {
    if (!img) return
    setZoom(1)
    setCenter({ x: img.naturalWidth / 2, y: img.naturalHeight / 2 })
  }

  const finish = () => {
    if (!img || !frameW) return
    setBusy(true)
    const outW = shape.outputWidth
    const outH = Math.round(outW / shape.aspect)
    // Never upscale beyond the picked area
    const srcW = frameW / scale
    const srcH = frameH / scale
    const w = Math.min(outW, Math.max(1, Math.round(srcW)))
    const h = Math.round(w / shape.aspect) || outH
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return setBusy(false)
    const png = type === 'image/png'
    if (!png) {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, w, h)
    }
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, shown.x - srcW / 2, shown.y - srcH / 2, srcW, srcH, 0, 0, w, h)
    try {
      canvas.toBlob(
        (blob) => {
          setBusy(false)
          if (blob) onDone(blob)
          else setFailed(true)
        },
        png ? 'image/png' : 'image/jpeg',
        0.9
      )
    } catch {
      // A picture from another site without CORS taints the canvas
      setBusy(false)
      setFailed(true)
    }
  }

  const left = frameW / 2 - shown.x * scale
  const top = frameH / 2 - shown.y * scale

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div role="dialog" aria-modal="true" aria-labelledby="crop-title" className="w-full max-w-2xl rounded-[26px] bg-[var(--bg-secondary)] p-5 shadow-2xl sm:p-6">
        <h2 id="crop-title" className="text-lg font-bold text-[var(--text-primary)]">
          {title}
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">{C.lead}</p>

        <div className={cn('mx-auto mt-5', shape.round ? 'max-w-[320px]' : 'w-full')}>
          <div
            ref={frameRef}
            tabIndex={0}
            role="application"
            aria-label={C.frameLabel}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
            className={cn(
              'relative w-full touch-none select-none overflow-hidden bg-[var(--bg-tertiary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]',
              img ? 'cursor-grab active:cursor-grabbing' : '',
              shape.round ? 'rounded-2xl' : 'rounded-xl'
            )}
            style={{ aspectRatio: String(shape.aspect) }}
          >
            {img && frameW > 0 && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={img.src}
                alt=""
                draggable={false}
                className="pointer-events-none absolute max-w-none"
                style={{ left, top, width: img.naturalWidth * scale, height: img.naturalHeight * scale }}
              />
            )}
            {!img && !failed && <div className="absolute inset-0 animate-pulse" />}
            {failed && <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-[var(--text-secondary)]">{C.failed}</p>}
            {shape.round && img && <div className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]" aria-hidden="true" />}
            {shape.narrowShare && img && (
              <div
                className="pointer-events-none absolute inset-y-0 border-x-2 border-dashed border-white/80"
                style={{ left: `${((1 - shape.narrowShare) / 2) * 100}%`, right: `${((1 - shape.narrowShare) / 2) * 100}%` }}
                aria-hidden="true"
              />
            )}
          </div>
          {shape.narrowShare && <p className="mt-2 text-xs text-[var(--text-muted)]">{C.phoneHint}</p>}
        </div>

        <div className="mt-5 flex items-center gap-3">
          <button type="button" className={btn.icon} aria-label={C.zoomOut} onClick={() => setZoomKeep(zoom / 1.2)} disabled={!img || zoom <= 1}>
            <Minus className="h-4 w-4" />
          </button>
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoomKeep(Number(e.target.value))}
            aria-label={C.zoom}
            disabled={!img}
            className="h-2 flex-1 cursor-pointer accent-[var(--accent-color)]"
          />
          <button type="button" className={btn.icon} aria-label={C.zoomIn} onClick={() => setZoomKeep(zoom * 1.2)} disabled={!img || zoom >= MAX_ZOOM}>
            <Plus className="h-4 w-4" />
          </button>
          <button type="button" className={btn.icon} aria-label={C.reset} title={C.reset} onClick={reset} disabled={!img}>
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button type="button" className={btn.ghost} onClick={onCancel}>
            {C.cancel}
          </button>
          <button type="button" className={btn.primary} onClick={finish} disabled={!img || failed || busy}>
            {busy ? C.working : C.apply}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
