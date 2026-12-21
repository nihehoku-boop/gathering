import type { Metadata } from 'next'
import { funnelDisplay, funnelSans } from '@/lib/fonts'
import { DEFAULT_ACCENT, LEGACY_ACCENTS } from '@/lib/accent'
import './globals.css'
import { Providers } from './providers'
import ServiceWorkerRegistration from '@/components/ServiceWorkerRegistration'
import SentryInit from '@/components/SentryInit'
import CookieConsentBanner from '@/components/CookieConsentBanner'
import GatedAnalytics from '@/components/GatedAnalytics'
import StructuredData from '@/components/StructuredData'
import { getLocale } from '@/lib/i18n/server'
import { NavTracker } from '@/components/ui/BackLink'


// Helper to safely create URL
const getMetadataBase = (): URL => {
  const url = process.env.NEXTAUTH_URL || 'https://colletro.com'
  try {
    // If URL doesn't have protocol, add https
    const urlWithProtocol = url.startsWith('http') ? url : `https://${url}`
    return new URL(urlWithProtocol)
  } catch {
    return new URL('https://colletro.com')
  }
}

const SITE_TEXT = {
  de: {
    title: 'Colletro – Deine Disney-Comic-Sammlung',
    description: 'Lustiges Taschenbuch und alle anderen Disney-Comics sammeln: jede Reihe mit Covern, Fortschritt, Wunschliste und Benachrichtigung bei neuen Bänden.',
  },
  en: {
    title: 'Colletro – Your Disney comics collection',
    description: 'Collect Lustiges Taschenbuch and other Disney comics: every series with covers, progress, a wishlist and alerts for new volumes.',
  },
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const text = SITE_TEXT[locale]
  return {
  title: {
    default: text.title,
    template: '%s | Colletro',
  },
  description: text.description,
  metadataBase: getMetadataBase(),
  keywords: ['Lustiges Taschenbuch', 'LTB', 'Disney Comics', 'Donald Duck', 'Micky Maus', 'Comic Sammlung', 'LTB Liste', 'Enten-Edition', 'collection tracker'],
  authors: [{ name: 'Colletro' }],
  creator: 'Colletro',
  publisher: 'Colletro',
  openGraph: {
    type: 'website',
    locale: locale === 'de' ? 'de_DE' : 'en_US',
    url: '/',
    siteName: 'Colletro',
    title: text.title,
    description: text.description,
    images: [
      {
        url: '/og-image.png', // You'll need to create this
        width: 1200,
        height: 630,
        alt: text.title,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: text.title,
    description: text.description,
    images: ['/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  }
}

const adjustBrightness = (color: string, percent: number) => {
  const num = parseInt(color.replace('#', ''), 16)
  const amt = Math.round(2.55 * percent)
  const R = Math.max(0, Math.min(255, (num >> 16) + amt))
  const G = Math.max(0, Math.min(255, ((num >> 8) & 0x00FF) + amt))
  const B = Math.max(0, Math.min(255, (num & 0x0000FF) + amt))
  return '#' + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1)
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Don't try to get accent color server-side - let client-side component handle it
  // This avoids hydration mismatches and ensures we always get the latest value
  const defaultAccentColor = DEFAULT_ACCENT
  const defaultAccentColorHover = adjustBrightness(defaultAccentColor, -20)
  const locale = await getLocale()

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        {/* Resource hints for faster external resource loading */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://res.cloudinary.com" />
        <link rel="dns-prefetch" href="https://assets.tcgdex.net" />
        <link rel="dns-prefetch" href="https://images.unsplash.com" />
        
        {/* Favicons: the SVG mark first, the PNG for browsers without SVG icons. Raise ?v= when the logo changes, browsers cache icons for a long time */}
        <link rel="icon" type="image/svg+xml" href="/logo-mark.svg?v=2" />
        <link rel="icon" type="image/png" href="/favicon.png?v=2" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=2" />
        <link rel="manifest" href="/manifest.json?v=2" />
        
        {/* Structured Data for SEO */}
        <StructuredData />
        
        {/* Inline critical script for accent color and theme - optimized */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                // Apply theme immediately to prevent flash
                let t='dark';
                try{t=localStorage.getItem('themeMode')||'dark'}catch(e){}
                if(t==='light'){document.documentElement.classList.add('light');document.documentElement.classList.remove('dark');}else{document.documentElement.classList.add('dark');document.documentElement.classList.remove('light');}
                
                // Apply accent color
                let c='${defaultAccentColor}';
                try{c=localStorage.getItem('accentColor')||c}catch(e){}
                const L=${JSON.stringify(LEGACY_ACCENTS)};c=(L[c.toUpperCase()]||c).toUpperCase();if(!/^#[0-9A-F]{6}$/.test(c))c='${DEFAULT_ACCENT}';
                const a=(c,p)=>{const n=parseInt(c.replace('#',''),16),m=Math.round(2.55*p),R=Math.max(0,Math.min(255,(n>>16)+m)),G=Math.max(0,Math.min(255,((n>>8)&0xFF)+m)),B=Math.max(0,Math.min(255,(n&0xFF)+m));return'#'+(0x1000000+R*0x10000+G*0x100+B).toString(16).slice(1)};
                const h=(h)=>{const n=h.replace('#',''),r=parseInt(n.substring(0,2),16)/255,g=parseInt(n.substring(2,4),16)/255,b=parseInt(n.substring(4,6),16)/255,m=Math.max(r,g,b),i=Math.min(r,g,b),l=(m+i)/2;let s=0,d=0;if(m!==i){d=m-i;s=l>0.5?d/(2-m-i):d/(m+i);switch(m){case r:d=((g-b)/d+(g<b?6:0))/6;break;case g:d=((b-r)/d+2)/6;break;case b:d=((r-g)/d+4)/6;break}}return Math.round(d*360)+' '+Math.round(s*100)+'% '+Math.round(l*100)+'%'};
                document.documentElement.style.setProperty('--accent-color',c);
                document.documentElement.style.setProperty('--accent-color-hover',a(c,8));
                document.documentElement.style.setProperty('--ring',h(c));
              })();
            `,
          }}
        />
      </head>
      <body className={`${funnelSans.variable} ${funnelDisplay.variable} ${funnelSans.className} antialiased`}>
        {/* Hide native splash when running inside Capacitor app */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                function hideSplash() {
                  try {
                    var C = window.Capacitor;
                    if (C && C.Plugins && C.Plugins.SplashScreen && typeof C.Plugins.SplashScreen.hide === 'function') {
                      C.Plugins.SplashScreen.hide();
                      return true;
                    }
                  } catch (e) {}
                  return false;
                }
                function tryHide() {
                  if (hideSplash()) return;
                  var attempts = 0;
                  var t = setInterval(function() {
                    if (hideSplash() || ++attempts > 20) clearInterval(t);
                  }, 100);
                }
                if (document.readyState === 'complete') tryHide();
                else window.addEventListener('load', tryHide);
                document.addEventListener('DOMContentLoaded', tryHide);
              })();
            `,
          }}
        />
        <SentryInit />
        <Providers locale={locale}>
          <NavTracker />
          {children}
          <CookieConsentBanner />
        </Providers>
        <ServiceWorkerRegistration />
        <GatedAnalytics />
      </body>
    </html>
  )
}

