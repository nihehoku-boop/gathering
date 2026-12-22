import Link from 'next/link'
import Image from 'next/image'
import { CupSoda, Heart } from 'lucide-react'
import LogoIcon from '../LogoIcon'
import InducksCredit from '../series/InducksCredit'
import { comicVineSize, skipOptimization } from '@/lib/image-hosts'
import type { Messages } from '@/lib/i18n/messages'
import { COMMUNITY_ENABLED } from '@/lib/features'

type Props = {
  covers: string[]
  L: Messages['landing']
  seriesNav: string
  releasesNav: string
  peopleNav: string
  charactersNav: string
  blogNav: string
}

/**
 * Footer of the start page: a strip of covers that light up on hover,
 * the project in one sentence with the tip button, four link columns,
 * then the credits and rights.
 */
export default function SiteFooter({ covers, L, seriesNav, releasesNav, peopleNav, charactersNav, blogNav }: Props) {
  const F = L.footer
  const columns: { title: string; links: { href: string; label: string; external?: boolean }[] }[] = [
    {
      title: F.explore,
      links: [
        { href: '/series', label: seriesNav },
        { href: '/people', label: peopleNav },
        { href: '/characters', label: charactersNav },
        ...(COMMUNITY_ENABLED ? [{ href: '/community', label: F.community }] : []),
        { href: '/releases', label: releasesNav },
      ],
    },
    {
      title: F.collect,
      links: [
        { href: '/collect/lustiges-taschenbuch', label: F.collectLtb },
        { href: '/collect/ltb-sonderreihen', label: F.collectSpecial },
        { href: '/collect/disney-comics', label: F.collectDisney },
      ],
    },
    {
      title: F.project,
      links: [
        { href: '/about', label: F.about },
        { href: '/blog', label: blogNav },
        { href: '/help', label: F.help },
      ],
    },
    {
      title: F.legal,
      links: [
        { href: '/impressum', label: F.imprint },
        { href: '/terms', label: F.terms },
        { href: '/privacy', label: F.privacy },
        { href: '/cookies', label: F.cookies },
        { href: '/cookies#settings', label: F.cookieSettings },
      ],
    },
  ]

  return (
    <footer className="relative overflow-hidden border-t border-[var(--border-color)] bg-[var(--bg-sidebar)]">
      {/* A row of covers along the top edge, colour on hover */}
      <div className="flex justify-center gap-2 overflow-hidden px-2 pt-0" aria-hidden="true">
        {covers.map((src, i) => (
          <div
            key={i}
            className="relative h-24 w-16 shrink-0 -translate-y-6 overflow-hidden rounded-b-md opacity-50 grayscale transition duration-300 hover:-translate-y-1 hover:opacity-100 hover:grayscale-0 sm:h-28 sm:w-[76px]"
          >
            <Image src={comicVineSize(src, 'scale_avatar')} alt="" fill sizes="76px" className="object-cover" unoptimized={skipOptimization(src)} />
          </div>
        ))}
      </div>

      <div className="container mx-auto max-w-7xl px-4 pb-8 pt-10 sm:px-6 lg:px-20 lg:pt-14">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.3fr)] lg:gap-12">
          <div>
            <Link href="/" className="inline-flex items-center gap-2 hover:opacity-80 smooth-transition">
              <LogoIcon width={28} height={28} className="h-7 w-7" />
              <span className="text-2xl font-bold tracking-tighter text-[var(--text-primary)]">Colletro</span>
            </Link>
            <p className="mt-4 max-w-sm leading-relaxed text-[var(--text-secondary)]">{F.tagline}</p>
            <a
              href="https://buymeacoffee.com/henske"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--accent-color)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)] smooth-transition hover:bg-[var(--accent-color-hover)]"
            >
              <CupSoda className="h-4 w-4" />
              {F.tip}
            </a>
          </div>

          <nav className="grid grid-cols-2 gap-8 sm:grid-cols-4" aria-label="Footer">
            {columns.map((col) => (
              <div key={col.title}>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">{col.title}</h3>
                <ul className="space-y-2">
                  {col.links.map((l) => (
                    <li key={l.href}>
                      {l.external ? (
                        <a href={l.href} target="_blank" rel="noopener noreferrer" className="text-sm text-[var(--text-secondary)] smooth-transition hover:text-[var(--text-primary)]">
                          {l.label}
                        </a>
                      ) : (
                        <Link href={l.href} className="text-sm text-[var(--text-secondary)] smooth-transition hover:text-[var(--text-primary)]">
                          {l.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-12 space-y-1.5 border-t border-[var(--border-color)] pt-6 text-xs text-[var(--text-muted)]">
          <p className="flex items-center gap-1.5 text-[var(--text-secondary)]">
            <Heart className="h-3.5 w-3.5 shrink-0 text-[#FF8FB8]" fill="#FF8FB8" />
            {L.privateNote}
          </p>
          <p>{L.rightsNote}</p>
          <p>
            {L.aiNote}{' '}
            <Link href="/about#ki" className="underline underline-offset-2 hover:text-[var(--text-primary)]">
              {L.aiMore}
            </Link>
          </p>
          <p>
            {L.coverNote.split('Comic Vine')[0]}
            <a href="https://comicvine.gamespot.com" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[var(--text-primary)]">
              Comic Vine
            </a>
            {L.coverNote.split('Comic Vine')[1]}
          </p>
          <InducksCredit />
        </div>
      </div>
    </footer>
  )
}
