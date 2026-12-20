'use client'

import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { ArrowRight, Sparkles, ChevronDown } from 'lucide-react'
import type { LandingData } from '@/lib/landing-data'
import CoverDrift from './landing/CoverDrift'
import Reveal from './landing/Reveal'
import CountUp from './landing/CountUp'
import ShelfDemo from './landing/ShelfDemo'
import { characterName } from '@/lib/inducks-shared'
import { skipOptimization } from '@/components/catalog/CatalogCard'
import LogoIcon from './LogoIcon'
import Link from 'next/link'
import Image from 'next/image'
import { COLLECT_PAGES } from '@/lib/collect-pages'
import { useI18n } from '@/lib/i18n/client'
import LanguageSwitch from './LanguageSwitch'
import InducksCredit from './series/InducksCredit'

export default function LandingPage({ data }: { data: LandingData }) {
  const router = useRouter()
  const { data: session } = useSession()
  const { messages, locale } = useI18n()
  const L = messages.landing

  const handleGetStarted = () => {
    if (session) {
      router.push('/')
    } else {
      router.push('/auth/signin')
    }
  }

  const fmt = (n: number) => n.toLocaleString(locale === 'de' ? 'de-DE' : 'en-US')

  return (
    <div className="min-h-screen text-[var(--text-primary)] overflow-hidden relative bg-[var(--bg-primary)]">
      {/* Halftone dot overlay – comic / trading card vibe */}
      {/* Hero Section - Discord Style */}
      <div className="relative z-10">
        {/* Navigation */}
        <nav className="sticky top-0 z-50 w-full bg-[var(--bg-primary)]/95 backdrop-blur-sm border-b border-[var(--border-color)]">
          <div className="container mx-auto px-4 sm:px-6 py-3 sm:py-4 lg:px-20 lg:py-6 flex items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0 hover:opacity-80 smooth-transition">
              <LogoIcon width={24} height={24} className="h-5 w-5 sm:h-6 sm:w-6 lg:h-8 lg:w-8" />
              <span className="text-base sm:text-lg lg:text-2xl font-bold text-[var(--text-primary)] tracking-tighter">Colletro</span>
            </Link>
            <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
              <LanguageSwitch />
              {!session && (
                <>
                  <Link 
                    href="/auth/signin"
                    className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] smooth-transition text-xs sm:text-sm font-medium hidden sm:block"
                  >
                    {messages.nav.signIn}
                  </Link>
                  <Button
                    onClick={handleGetStarted}
                    className="bg-[var(--accent-color)] hover:bg-[var(--accent-color-hover)] text-[var(--accent-ink)] smooth-transition rounded-full px-3 sm:px-5 lg:px-6 text-xs sm:text-sm py-1.5 sm:py-2 lg:py-2.5 whitespace-nowrap"
                  >
                    {messages.nav.getStarted}
                  </Button>
                </>
              )}
              {session && (
                <Button
                  onClick={handleGetStarted}
                  className="bg-[var(--accent-color)] hover:bg-[var(--accent-color-hover)] text-[var(--accent-ink)] smooth-transition rounded-full px-3 sm:px-5 lg:px-6 text-xs sm:text-sm py-1.5 sm:py-2 lg:py-2.5 whitespace-nowrap"
                >
                  {messages.nav.myCollections}
                </Button>
              )}
            </div>
          </div>
        </nav>

        {/* Hero: text and a wall of real covers */}
        <div className="relative z-10 container mx-auto px-4 sm:px-6 lg:px-20 pt-10 pb-12 sm:pt-16 lg:pt-20 lg:pb-20">
          <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-10 lg:gap-14 items-center max-w-7xl mx-auto">
            <div className="text-center lg:text-left">
              <h1 className="text-[40px] sm:text-5xl lg:text-6xl xl:text-[68px] font-extrabold mb-5 leading-[1.02] tracking-[-0.035em] text-[var(--text-primary)]">
                {L.heroLead}
                {L.heroHighlight && (
                  <>
                    {' '}
                    <span className="whitespace-nowrap rounded-lg bg-[var(--accent-color)] px-2 text-[var(--accent-ink)] [box-decoration-break:clone]">{L.heroHighlight}</span>
                  </>
                )}
              </h1>
              <p className="text-base sm:text-lg lg:text-xl text-[var(--text-secondary)] mb-7 leading-relaxed max-w-xl mx-auto lg:mx-0">{L.heroBody}</p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start">
                <Button
                  onClick={handleGetStarted}
                  size="lg"
                  className="bg-[var(--accent-color)] hover:bg-[var(--accent-color-hover)] text-[var(--accent-ink)] text-base px-7 py-5 rounded-full smooth-transition group w-full sm:w-auto"
                >
                  {session ? L.ctaGo : L.ctaStart}
                  <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 smooth-transition" />
                </Button>
                <Link href="/series" className="w-full sm:w-auto">
                  <Button
                    variant="outline"
                    size="lg"
                    className="border-[var(--border-hover)] text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] text-base px-7 py-5 rounded-full smooth-transition w-full sm:w-auto"
                  >
                    {L.browseSeries}
                  </Button>
                </Link>
              </div>
            </div>
            <div className="relative h-[420px] overflow-hidden rounded-[28px] sm:h-[520px] lg:h-[600px] [mask-image:linear-gradient(to_bottom,transparent,black_14%,black_86%,transparent)]">
              <CoverDrift images={data.covers.map((c) => c.image)} columns={4} coverWidth={150} className="h-full -rotate-[5deg] scale-[1.12]" />
            </div>
          </div>
        </div>
      </div>

      {/* The catalogue in numbers */}
      <div className="border-y border-[var(--border-color)] bg-[var(--bg-secondary)]">
        <dl className="container mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-4 lg:px-20">
          {[
            [data.totals.series, L.statSeries],
            [data.totals.issues, L.statIssues],
            [data.totals.stories, L.statStories],
            [data.totals.people, L.statPeople],
          ].map(([n, label]) => (
            <div key={label as string} className="text-center lg:text-left">
              <dt className="sr-only">{label}</dt>
              <dd className="font-display text-3xl font-extrabold tracking-[-0.03em] tabular-nums text-[var(--text-primary)] sm:text-4xl"><CountUp value={n as number} locale={locale} /></dd>
              <dd className="text-sm text-[var(--text-secondary)]">{label}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* Popular series */}
      <section className="container mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-20 lg:py-24">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold tracking-[-0.02em] sm:text-4xl">{L.seriesTitle}</h2>
            <p className="mt-2 max-w-xl text-[var(--text-secondary)]">{L.seriesBody}</p>
          </div>
          <Link href="/series" className="inline-flex items-center gap-1 font-medium text-[var(--accent-text)] hover:underline underline-offset-4">
            {L.seriesAll} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {data.series.map((s, i) => (
            <li key={s.slug}>
              <Reveal delay={(i % 4) * 90} className="h-full">
              <Link
                href={`/series/${s.slug}`}
                className="group block h-full rounded-2xl bg-[var(--bg-secondary)] p-3 smooth-transition hover:-translate-y-1 hover:bg-[var(--bg-tertiary)]"
              >
                <div
                  className="relative mb-3 aspect-[4/5] overflow-hidden rounded-xl"
                  style={{ background: `color-mix(in srgb, ${TINTS[i % TINTS.length]} 22%, var(--bg-primary))` }}
                >
                  {s.cover && (
                    <Image
                      src={s.cover}
                      alt=""
                      fill
                      sizes="(min-width: 640px) 25vw, 50vw"
                      className="object-contain p-3 drop-shadow-[0_10px_18px_rgba(0,0,0,0.35)] smooth-transition group-hover:scale-[1.04] group-hover:-rotate-1"
                      unoptimized={skipOptimization(s.cover)}
                    />
                  )}
                </div>
                <div className="line-clamp-2 font-semibold leading-snug text-[var(--text-primary)]">{s.title}</div>
                <div className="mt-0.5 text-sm text-[var(--text-secondary)]">
                  {fmt(s.issueCount)} {L.issues}
                </div>
              </Link>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      {/* Stories, artists and characters */}
      <section className="container mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-20 lg:pb-24">
        <Reveal>
        <div className="rounded-[28px] bg-[var(--bg-secondary)] p-6 sm:p-10">
          <div className="mb-8 max-w-2xl">
            <h2 className="text-3xl font-bold tracking-[-0.02em] sm:text-4xl">{L.discoverTitle}</h2>
            <p className="mt-3 text-[var(--text-secondary)] leading-relaxed">{L.discoverBody}</p>
          </div>
          <div className="space-y-7">
            <NameGroup label={L.peopleLabel} hrefBase="/people" names={data.people.map((p) => ({ code: p.code, name: p.name, count: p.storyCount }))} unit={L.stories} fmt={fmt} />
            <NameGroup
              label={L.charactersLabel}
              hrefBase="/characters"
              names={data.characters.map((c) => ({ code: c.code, name: characterName(c, locale), count: c.storyCount }))}
              unit={L.stories}
              fmt={fmt}
            />
          </div>
        </div>
        </Reveal>
      </section>

      {/* Try it: tick off real volumes */}
      <section className="container mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-20 lg:pb-20">
        <Reveal className="grid items-center gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
          <div>
            <h2 className="text-3xl font-bold tracking-[-0.02em] sm:text-4xl">{L.demoTitle}</h2>
            <p className="mt-3 text-lg leading-relaxed text-[var(--text-secondary)]">{L.demoBody}</p>
          </div>
          <ShelfDemo
            shelf={data.shelf}
            labels={{ series: L.demoSeries, owned: L.demoOwned, wish: L.demoWish, hint: L.demoHint, missing: L.missing }}
          />
        </Reveal>
      </section>

      {/* Everything else, as a slow ticker */}
      <div className="overflow-hidden border-y border-[var(--border-color)] py-5" aria-label={L.ticker.join(', ')}>
        <div className="ticker flex w-max gap-10 whitespace-nowrap" aria-hidden="true">
          {[...L.ticker, ...L.ticker].map((t, i) => (
            <span key={i} className="flex items-center gap-10 font-display text-2xl font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-3xl">
              {t}
              <span className="text-[var(--accent-text)]">✦</span>
            </span>
          ))}
        </div>
      </div>


      {/* FAQ Section */}
      <div className="relative py-12 sm:py-16 lg:py-32 z-10">
        <div className="container mx-auto px-4 sm:px-6 lg:px-20">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-8 sm:mb-12 animate-fade-in">
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-3 sm:mb-4 text-[var(--text-primary)]">
                {L.faqTitle}
              </h2>
              <p className="text-lg sm:text-xl text-[var(--text-secondary)]">
                {L.faqSubtitle}
              </p>
            </div>

            <div className="space-y-4">
              {L.faq.map((faq, index) => (
                <details
                  key={index}
                  className="group bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl overflow-hidden smooth-transition hover:border-[var(--accent-color)]/30 animate-fade-up"
                  style={{
                    animationDelay: `${index * 0.1}s`,
                    animationFillMode: 'both',
                  }}
                >
                  <summary className="flex items-center justify-between p-4 sm:p-6 cursor-pointer list-none text-[var(--text-primary)] font-medium text-base sm:text-lg smooth-transition hover:text-[var(--accent-text)]">
                    <span className="pr-4">{faq.q}</span>
                    <ChevronDown className="h-4 w-4 sm:h-5 sm:w-5 text-[var(--text-secondary)] group-open:rotate-180 smooth-transition flex-shrink-0" />
                  </summary>
                  <div className="px-4 sm:px-6 pb-4 sm:pb-6 text-[var(--text-secondary)] leading-relaxed faq-answer text-sm sm:text-base">
                    {faq.a}
                  </div>
                </details>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="relative py-12 sm:py-16 lg:py-32">
        <div className="container mx-auto px-4 sm:px-6 lg:px-20">
        <div className="max-w-4xl mx-auto text-center">
            <div className="relative p-6 sm:p-8 lg:p-16 bg-[var(--bg-secondary)] rounded-2xl sm:rounded-3xl overflow-hidden">
              {/* Background gradient */}
              
              <div className="relative z-10">
                <div className="inline-block mb-4 sm:mb-6">
                  <Sparkles className="h-8 w-8 sm:h-12 sm:w-12 text-[var(--accent-text)]" />
                </div>
                <h2 className="text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-bold mb-3 sm:mb-4 text-[var(--text-primary)]">
              {L.ctaTitle}
            </h2>
            <p className="text-base sm:text-lg lg:text-xl text-[var(--text-secondary)] mb-6 sm:mb-8 max-w-2xl mx-auto px-2 sm:px-0">
                  {L.ctaBody}
            </p>
            <Button
              onClick={handleGetStarted}
              size="lg"
              className="bg-[var(--accent-color)] hover:bg-[var(--accent-color-hover)] text-[var(--accent-ink)] text-sm sm:text-base lg:text-lg px-6 sm:px-8 py-4 sm:py-6 rounded-full smooth-transition group w-full sm:w-auto"
            >
                  {session ? L.ctaGo : L.ctaFree}
              <ArrowRight className="ml-2 h-4 w-4 sm:h-5 sm:w-5 group-hover:translate-x-1 smooth-transition" />
            </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* What do you collect? */}
      <div className="relative py-10 sm:py-14 border-t border-[var(--border-color)]">
        <div className="container mx-auto px-4 sm:px-6 lg:px-20">
          <p className="text-center text-[var(--text-secondary)] text-sm sm:text-base mb-4 sm:mb-6">
            {L.more}
          </p>
          <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
            {COLLECT_PAGES.map((page) => (
              <Link
                key={page.slug}
                href={`/collect/${page.slug}`}
                className="px-4 py-2 rounded-full text-sm font-medium bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--text-primary)] hover:border-[var(--accent-color)] hover:text-[var(--accent-text)] smooth-transition"
              >
                {page.label}
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="relative border-t border-[var(--border-color)] bg-[var(--bg-sidebar)] py-8 sm:py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-20">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4 sm:gap-6">
            <div className="flex items-center gap-2">
              <LogoIcon width={24} height={24} className="h-5 w-5 sm:h-6 sm:w-6" />
              <span className="text-lg sm:text-xl font-bold text-[var(--text-primary)] tracking-tighter">Colletro</span>
            </div>
            <div className="flex items-center gap-4 sm:gap-6 text-[var(--text-secondary)] text-xs sm:text-sm flex-wrap justify-center">
              <Link href="/blog" className="hover:text-[var(--text-primary)] smooth-transition">
                {L.footer.blog}
              </Link>
              <Link href="/about" className="hover:text-[var(--text-primary)] smooth-transition">
                {L.footer.about}
              </Link>
              <Link href="/series" className="hover:text-[var(--text-primary)] smooth-transition">
                {messages.series.nav}
              </Link>
              <Link href="/help" className="hover:text-[var(--text-primary)] smooth-transition">
                {L.footer.help}
              </Link>
              <Link href="/impressum" className="hover:text-[var(--text-primary)] smooth-transition">
                {L.footer.imprint}
              </Link>
              <Link href="/terms" className="hover:text-[var(--text-primary)] smooth-transition">
                {L.footer.terms}
              </Link>
              <Link href="/privacy" className="hover:text-[var(--text-primary)] smooth-transition">
                {L.footer.privacy}
              </Link>
              <Link href="/cookies" className="hover:text-[var(--text-primary)] smooth-transition">
                {L.footer.cookies}
              </Link>
              <Link href="/cookies#settings" className="hover:text-[var(--text-primary)] smooth-transition">
                {L.footer.cookieSettings}
              </Link>
              {session && (
                <>
                  <Link href="/community" className="hover:text-[var(--text-primary)] smooth-transition">
                    {L.footer.community}
                  </Link>
                  <Link href="/recommended" className="hover:text-[var(--text-primary)] smooth-transition">
                    {L.footer.readyMade}
                  </Link>
                </>
              )}
            </div>
          </div>
          <InducksCredit className="mt-6 text-center md:text-left" />
          <p className="mt-2 text-center text-sm text-[var(--text-muted)] md:text-left">
            {L.coverNote.split('Comic Vine')[0]}
            <a href="https://comicvine.gamespot.com" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[var(--text-primary)]">
              Comic Vine
            </a>
            {L.coverNote.split('Comic Vine')[1]}
          </p>
        </div>
      </footer>
    </div>
  )
}

// Playful tints behind covers and icons, from the app's palette
const TINTS = ['#FFD45C', '#7C93FF', '#FF8FB8', '#7FE0C4', '#FF9A76', '#C3A6FF']

function NameGroup({ label, hrefBase, names, unit, fmt }: { label: string; hrefBase: string; names: { code: string; name: string; count: number }[]; unit: string; fmt: (n: number) => string }) {
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold text-[var(--text-secondary)]">{label}</h3>
      <ul className="flex flex-wrap gap-2">
        {names.map((n) => (
          <li key={n.code}>
            <Link
              href={`${hrefBase}/${encodeURIComponent(n.code)}`}
              className="inline-flex items-baseline gap-2 rounded-full bg-[var(--bg-primary)] px-4 py-2 smooth-transition hover:bg-[var(--accent-color)] hover:text-[var(--accent-ink)] group"
            >
              <span className="font-semibold">{n.name}</span>
              <span className="text-sm text-[var(--text-muted)] group-hover:text-[var(--accent-ink)]">
                {fmt(n.count)} {unit}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
