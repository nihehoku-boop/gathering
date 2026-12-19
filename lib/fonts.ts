import { Funnel_Display, Funnel_Sans } from 'next/font/google'

// Site-wide fonts: Funnel Display for headings, Funnel Sans for text
export const funnelDisplay = Funnel_Display({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-display',
  display: 'swap',
})

export const funnelSans = Funnel_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-sans',
  display: 'swap',
})
