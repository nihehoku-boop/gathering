import type { ReactNode } from 'react'
import CoverDrift from '@/components/landing/CoverDrift'
import { landingData } from '@/lib/landing-data'

/** Sign-in, sign-up and password pages share a slowly drifting wall of covers in black and white. */
export default async function AuthLayout({ children }: { children: ReactNode }) {
  const covers = await landingData()
    .then((d) => d.backdrop)
    .catch(() => [] as string[])
  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--bg-primary)]">
      <div className="pointer-events-none fixed inset-0 z-0">
        <CoverDrift images={covers} columns={7} coverWidth={180} className="h-[130vh] -translate-y-[10vh] -rotate-[4deg] scale-110 opacity-[0.22]" imageClassName="grayscale contrast-125" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--bg-primary)_55%,transparent)_0%,var(--bg-primary)_85%)]" />
      </div>
      {children}
    </div>
  )
}
