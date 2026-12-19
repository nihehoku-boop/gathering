'use client'

import { signOut, useSession } from 'next-auth/react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import Image from 'next/image'
import { LogOut, User, Star, Settings, Info, Trophy, Award, BarChart3, Menu, X, PanelLeft, CheckCircle2 } from 'lucide-react'
import LogoIcon from './LogoIcon'
import { useEffect, useState, useRef } from 'react'
import { getBadgeEmoji } from '@/lib/badges'
import { useMobileMenu } from '@/contexts/MobileMenuContext'
import EmailVerificationBanner from './EmailVerificationBanner'

export default function Navbar() {
  const { toggleSidebar } = useMobileMenu()
  const { data: session } = useSession()
  const router = useRouter()
  const pathname = usePathname()
  const [isAdmin, setIsAdmin] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (session?.user?.id) {
      fetch('/api/user/check-admin')
        .then(res => res.json())
        .then(data => {
          setIsAdmin(data.isAdmin || false)
        })
        .catch(() => setIsAdmin(false))
    } else {
      setIsAdmin(false)
    }
  }, [session])

  // Close mobile menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (isMobileMenuOpen && menuRef.current && menuButtonRef.current) {
        const target = event.target as Node
        if (!menuRef.current.contains(target) && !menuButtonRef.current.contains(target)) {
          setIsMobileMenuOpen(false)
        }
      }
    }

    if (isMobileMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('touchstart', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
    }
  }, [isMobileMenuOpen])

  const menuItems = session ? [
    ...(isAdmin ? [{ label: 'Admin', icon: Star, path: '/admin' }] : []),
    { label: 'Achievements', iconSrc: '/icons/achievments.svg', path: '/achievements' },
    { label: 'Leaderboard', iconSrc: '/icons/leaderboard.svg', path: '/leaderboard' },
    { label: 'Statistics', iconSrc: '/icons/statistic.png', path: '/statistics' },
    { label: 'About', iconSrc: '/icons/info123.png', path: '/about' },
    { label: 'Settings', iconSrc: '/icons/settings.svg', path: '/settings' },
  ] : []

  return (
    <>
      <EmailVerificationBanner />
      <nav className="border-b border-[var(--border-color)] glass sticky top-0 z-50 lg:ml-64" style={{ top: 'var(--banner-height, 0px)' }}>
        <div className="container mx-auto px-4 sm:px-6 h-[73px] flex items-center">
          <div className="flex justify-between items-center gap-4 w-full">
          {/* Mobile: Sidebar toggle button */}
          <button
            onClick={toggleSidebar}
            className="lg:hidden text-[var(--text-secondary)] hover:text-[var(--text-primary)] smooth-transition p-2 -ml-2"
            aria-label="Open sidebar"
          >
            <PanelLeft className="h-6 w-6" />
          </button>

          {/* Mobile: Logo in center */}
          <Link href="/" className="lg:hidden flex-1 flex items-center justify-center gap-2 hover:opacity-80 smooth-transition">
            <LogoIcon width={24} height={24} className="h-6 w-6" />
            <span className="font-display text-xl font-extrabold tracking-[-0.02em] text-[var(--text-primary)]">
              Colletro
            </span>
            <span className="rounded-full border border-[var(--border-hover)] px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              Beta
            </span>
          </Link>

          {/* Desktop: Menu items */}
          <div className="hidden lg:flex items-center gap-6 flex-1">
            {menuItems.map((item) => (
              <button
                key={item.path}
                onClick={() => router.push(item.path)}
                className={`text-sm smooth-transition flex items-center gap-1.5 ${
                  pathname === item.path 
                    ? 'text-[var(--text-primary)] font-semibold underline decoration-[var(--accent-color)] decoration-2 underline-offset-[10px]' 
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {'iconSrc' in item && item.iconSrc ? (
                  <Image src={item.iconSrc} alt="" width={16} height={16} className="h-4 w-4" />
                ) : (
                  'icon' in item && item.icon && <item.icon className="h-4 w-4" />
                )}
                {item.label}
              </button>
            ))}
          </div>

          {/* Desktop: Menu items */}
          <div className="hidden lg:flex items-center gap-4">
            {session && (
              <>
                <button
                  onClick={() => router.push('/profile')}
                  className={`text-sm smooth-transition flex items-center gap-1.5 ${
                    pathname === '/profile' 
                      ? 'text-[var(--text-primary)] font-semibold underline decoration-[var(--accent-color)] decoration-2 underline-offset-[10px]' 
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <User className="h-4 w-4" />
                  <span className="text-[var(--text-primary)] flex items-center gap-1.5">
                    {session.user?.badge && (
                      <span className="text-base">{getBadgeEmoji(session.user.badge) || session.user.badge}</span>
                    )}
                    {session.user?.name || session.user?.email}
                    {(session.user as any)?.isVerified && (
                      <span title="Verified account">
                        <CheckCircle2 className="h-4 w-4 text-[var(--info-color)] flex-shrink-0" />
                      </span>
                    )}
                  </span>
                </button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => signOut({ callbackUrl: '/auth/signin' })}
                  className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] smooth-transition"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Sign Out
                </Button>
              </>
            )}
          </div>

          {/* Mobile: Profile picture and menu dropdown */}
          {session && (
            <div className="lg:hidden flex items-center gap-2">
              {/* Profile picture/avatar */}
              <button
                onClick={() => router.push('/profile')}
                className="flex items-center justify-center w-8 h-8 rounded-full bg-[var(--bg-tertiary)] hover:bg-[var(--bg-hover)] smooth-transition overflow-hidden"
                aria-label="Profile"
              >
                {(session.user as any)?.image ? (
                  <img 
                    src={(session.user as any).image} 
                    alt={session.user?.name || 'Profile'} 
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="h-4 w-4 text-[var(--text-secondary)]" />
                )}
              </button>
              
              {/* Menu dropdown button */}
              <div className="relative">
                <button
                  ref={menuButtonRef}
                  onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                  className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] smooth-transition p-2"
                  aria-label="Open menu"
                >
                  {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
                </button>
              
              {/* Mobile dropdown menu */}
              {isMobileMenuOpen && (
                <>
                  <div 
                    className="fixed inset-0 bg-black/50 z-[60] lg:hidden"
                    onClick={() => setIsMobileMenuOpen(false)}
                  />
                  <div 
                    ref={menuRef}
                    className="fixed w-56 max-w-[calc(100vw-2rem)] bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-lg shadow-lg z-[70] overflow-hidden"
                    style={{
                      top: menuButtonRef.current ? `${menuButtonRef.current.getBoundingClientRect().bottom + 8}px` : '4rem',
                      right: '1rem',
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {menuItems.map((item) => (
                      <button
                        key={item.path}
                        onClick={() => {
                          router.push(item.path)
                          setIsMobileMenuOpen(false)
                        }}
                        className={`w-full px-4 py-3 text-left text-sm smooth-transition flex items-center gap-2 ${
                          pathname === item.path
                            ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)] font-medium'
                            : 'text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]'
                        }`}
                      >
                        {'iconSrc' in item && item.iconSrc ? (
                          <Image src={item.iconSrc} alt="" width={16} height={16} className="h-4 w-4" />
                        ) : (
                          'icon' in item && item.icon && <item.icon className="h-4 w-4" />
                        )}
                        {item.label}
                      </button>
                    ))}
                    {/* Sign Out button in mobile menu */}
                    <div className="border-t border-[var(--border-color)]">
                      <button
                        onClick={() => {
                          signOut({ callbackUrl: '/auth/signin' })
                          setIsMobileMenuOpen(false)
                        }}
                        className="w-full px-4 py-3 text-left text-sm smooth-transition flex items-center gap-2 text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                </>
              )}
              </div>
            </div>
          )}
          </div>
        </div>
      </nav>
    </>
  )
}

