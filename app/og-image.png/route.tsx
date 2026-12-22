import { ImageResponse } from 'next/og'
import { DEFAULT_ACCENT } from '@/lib/accent'

// Built once at deploy time, served as /og-image.png (the preview image for shared links)
export const dynamic = 'force-static'

const INK = '#1C1D22'
const BG = '#1E1F24'
const TEXT = '#F3F1EC'
const MUTED = '#B9B6AE'

// The duck mark from public/logo-mark.svg
const MARK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="${DEFAULT_ACCENT}"/><g transform="translate(3.500 10.304) scale(0.09338)"><path d="M0,103.98v-7.52c14.66-16.99,33.67-29.94,55.34-37.23-1.41-6.97-1.04-14.07.25-21.23,1.44-7.93,4.22-15.23,9.13-21.59C76.73.85,96.41-3.07,114.92,2.23c6.14,1.76,11.62,4.38,17.38,7.05l14.87,6.9c8.63,4,17.26,7.32,26.34,10.18,11.01,3.45,14.63,2.22,25.21-.06,17.23-3.73,37.09-5.08,53.17,2.67,13.62,6.56,18.1,19.43,14.76,33.86-4.48,16.99-18.1,29.38-33.89,36.54l-.07,22.56c0,1.12-.99,1.8-2.15,1.81h-127.73c-1.31,0-2.23-.94-2.23-2.11v-18.6s-10.05-3.69-10.05-3.69c-6.02-2.58-11.6-5.66-16.69-9.73-20.87,8.44-35.33,25.4-47.07,43.9-.7,1.08-1.68,1.56-2.8,1.24-.85-.25-1.42-1.29-1.3-2.47.97-9.8,2.25-19.37,3.78-29.06L0,103.98Z" fill="${INK}"/><path d="M262.87,62.91c-3.21,11.18-10.79,19.95-20.17,26.68-8.41,6.05-17.74,9.5-28.06,10.99-22.05,3.19-44.04,5.22-66.37,5.05-11.8-.09-23.15-.98-34.63-3.17-24.47-4.66-50.31-17.26-54.77-43.87-1.68-10.05-.53-20.23,3.08-29.81,5.56-14.76,18.11-23.75,33.89-25.01,16.21-1.3,28.45,5.87,42.7,12.45,11.58,5.35,23.08,10.17,35.23,14,6.76,2.14,13.17,2.49,20.08.84,16.23-3.86,33.98-6.32,50.08-1.37,9.19,2.83,16.65,7.78,19.23,17.37C264.58,52.29,264.39,57.61,262.87,62.91Z" fill="${INK}"/></g></svg>`

export async function GET() {
  // A loose stack of comic spines in the accent colour, no real covers (their rights are not ours)
  const tiles = [
    { x: 790, y: 70, r: -8, o: 0.95 },
    { x: 930, y: 120, r: 6, o: 0.55 },
    { x: 850, y: 300, r: 3, o: 0.75 },
    { x: 1000, y: 330, r: -5, o: 0.35 },
    { x: 720, y: 360, r: -12, o: 0.3 },
  ]
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: BG, position: 'relative', fontFamily: 'sans-serif' }}>
        {tiles.map((t, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: t.x,
              top: t.y,
              width: 170,
              height: 240,
              borderRadius: 18,
              background: DEFAULT_ACCENT,
              opacity: t.o,
              transform: `rotate(${t.r}deg)`,
              display: 'flex',
              flexDirection: 'column',
              padding: 18,
              gap: 10,
            }}
          >
            <div style={{ height: 14, width: 110, borderRadius: 7, background: INK, opacity: 0.85 }} />
            <div style={{ height: 10, width: 70, borderRadius: 5, background: INK, opacity: 0.5 }} />
          </div>
        ))}
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 80px', width: 720, height: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`data:image/svg+xml,${encodeURIComponent(MARK)}`} width={92} height={92} alt="" />
            <div style={{ fontSize: 76, fontWeight: 800, color: TEXT, letterSpacing: -2 }}>Colletro</div>
          </div>
          <div style={{ marginTop: 40, fontSize: 54, fontWeight: 800, color: TEXT, lineHeight: 1.1, letterSpacing: -1 }}>
            Deine Disney-Comics, alle an einem Ort.
          </div>
          <div style={{ marginTop: 26, fontSize: 28, color: MUTED, lineHeight: 1.35 }}>
            Lustiges Taschenbuch, Micky Maus und über 600 weitere Reihen. Mit Covern, Fortschritt und Wunschliste.
          </div>
          <div style={{ marginTop: 36, display: 'flex' }}>
            <div style={{ background: DEFAULT_ACCENT, color: INK, fontSize: 26, fontWeight: 700, padding: '12px 28px', borderRadius: 999 }}>colletro.com</div>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  )
}
