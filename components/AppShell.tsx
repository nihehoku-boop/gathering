import type { ReactNode } from 'react'
import Navbar from '@/components/Navbar'
import Sidebar from '@/components/Sidebar'

/** Page frame for signed-in pages: sidebar, top bar and a centred content column. */
export default function AppShell({ children, wide = true }: { children: ReactNode; wide?: boolean }) {
  return (
    <>
      <Sidebar />
      <Navbar />
      <main className="min-h-screen bg-[var(--bg-primary)] lg:ml-64">
        <div className={`mx-auto px-4 pb-16 pt-7 sm:px-8 lg:px-10 ${wide ? 'max-w-[1600px]' : 'max-w-5xl'}`}>
          {children}
        </div>
      </main>
    </>
  )
}
