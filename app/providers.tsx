'use client'

import { SessionProvider } from 'next-auth/react'
import { MobileMenuProvider } from '@/contexts/MobileMenuContext'
import { ThemeProvider } from '@/components/ThemeProvider'
import AccentColorLoader from '@/components/AccentColorLoader'
import { ToastProvider } from '@/components/Toaster'
import { I18nProvider } from '@/lib/i18n/client'
import BottomNav from '@/components/BottomNav'
import type { Locale } from '@/lib/i18n/config'

export function Providers({ children, locale }: { children: React.ReactNode; locale: Locale }) {
  return (
    <I18nProvider locale={locale}>
    <SessionProvider>
      <ThemeProvider>
        <MobileMenuProvider>
          <ToastProvider>
            <AccentColorLoader />
            {children}
            <BottomNav />
          </ToastProvider>
        </MobileMenuProvider>
      </ThemeProvider>
    </SessionProvider>
    </I18nProvider>
  )
}



