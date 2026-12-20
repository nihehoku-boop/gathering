'use client'

import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { ArrowRight, Sparkles, ChevronDown, Bell, Heart, Link as LinkIcon } from 'lucide-react'
import { variantCover } from '@/lib/variant-covers'
import { skipOptimization } from '@/lib/image-hosts'
import type { LandingData } from '@/lib/landing-data'
import CoverDrift from './landing/CoverDrift'
import Reveal from './landing/Reveal'
import CountUp from './landing/CountUp'
import ShelfDemo from './landing/ShelfDemo'
import { characterName } from '@/lib/inducks-shared'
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

        {/* Hero: the drifting cover wall from the sign-in pages, text in the middle */}
        <div className="relative isolate overflow-hidden">
          <div className="pointer-events-none absolute inset-0 -z-10">
            <CoverDrift
              images={data.covers.map((c) => c.image)}
              columns={8}
              coverWidth={170}
              className="h-[140%] -translate-y-[12%] -rotate-[4deg] scale-110 opacity-[0.28]"
              imageClassName="grayscale contrast-125"
            />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--bg-primary)_70%,transparent)_0%,color-mix(in_srgb,var(--bg-primary)_35%,transparent)_45%,var(--bg-primary)_95%)]" />
            <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-[var(--bg-primary)]" />
          </div>
          <div className="container mx-auto flex min-h-[78vh] max-w-4xl flex-col items-center justify-center px-4 py-20 text-center sm:px-6 lg:py-28">
            <h1 className="mb-6 text-[42px] font-extrabold leading-[1.02] tracking-[-0.035em] text-[var(--text-primary)] sm:text-6xl lg:text-7xl">
              {L.heroLead}
              {L.heroHighlight && (
                <>
                  {' '}
                  <span className="whitespace-nowrap rounded-lg bg-[var(--accent-color)] px-2 text-[var(--accent-ink)] [box-decoration-break:clone]">{L.heroHighlight}</span>
                </>
              )}
            </h1>
            <p className="mx-auto mb-8 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg lg:text-xl">{L.heroBody}</p>
            <div className="flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
              <Button
                onClick={handleGetStarted}
                size="lg"
                className="group w-full rounded-full bg-[var(--accent-color)] px-7 py-5 text-base text-[var(--accent-ink)] smooth-transition hover:bg-[var(--accent-color-hover)] sm:w-auto"
              >
                {session ? L.ctaGo : L.ctaStart}
                <ArrowRight className="ml-2 h-5 w-5 smooth-transition group-hover:translate-x-1" />
              </Button>
              <Link href="/series" className="w-full sm:w-auto">
                <Button
                  variant="outline"
                  size="lg"
                  className="w-full rounded-full border-[var(--border-hover)] bg-[color-mix(in_srgb,var(--bg-primary)_60%,transparent)] px-7 py-5 text-base text-[var(--text-primary)] backdrop-blur-sm smooth-transition hover:bg-[var(--bg-tertiary)] sm:w-auto"
                >
                  {L.browseSeries}
                </Button>
              </Link>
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

      {/* What is inside: a real volume with its Inducks contents */}
      <section className="container mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-20 lg:pb-24">
        <Reveal>
          <div className="rounded-[28px] bg-[var(--bg-secondary)] p-6 sm:p-10">
            <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14">
              <div>
                <h2 className="text-3xl font-bold tracking-[-0.02em] sm:text-4xl">{L.discoverTitle}</h2>
                <p className="mt-3 leading-relaxed text-[var(--text-secondary)]">{L.discoverBody}</p>
                <p className="mt-5 text-sm text-[var(--text-muted)]">
                  <a href="https://inducks.org" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[var(--text-primary)]">
                    {L.inducksNote}
                  </a>
                </p>
              </div>
              {data.sample && <SampleVolume sample={data.sample} labels={{ label: L.sampleLabel, more: L.sampleMore, pages: L.pagesShort }} />}
            </div>
            <div className="mt-10 border-t border-[var(--border-color)] pt-7">
              <h3 className="mb-4 text-sm font-semibold text-[var(--text-secondary)]">{L.browseHint}</h3>
              <ul className="flex flex-wrap gap-2">
                {[
                  ...data.people.map((p) => ({ href: `/people/${encodeURIComponent(p.code)}`, name: p.name, count: p.storyCount })),
                  ...data.characters.map((c) => ({ href: `/characters/${encodeURIComponent(c.code)}`, name: characterName(c, locale), count: c.storyCount })),
                ].map((n) => (
                  <li key={n.href}>
                    <Link
                      href={n.href}
                      className="group inline-flex items-baseline gap-2 rounded-full bg-[var(--bg-primary)] px-4 py-2 smooth-transition hover:bg-[var(--accent-color)] hover:text-[var(--accent-ink)]"
                    >
                      <span className="font-semibold">{n.name}</span>
                      <span className="text-sm text-[var(--text-muted)] group-hover:text-[var(--accent-ink)]">
                        {fmt(n.count)} {L.stories}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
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

      {/* What else it does, one row each with a small picture */}
      <section className="container mx-auto max-w-7xl px-4 pb-10 sm:px-6 lg:px-20">
        <h2 className="mb-6 text-3xl font-bold tracking-[-0.02em] sm:text-4xl">{L.moreTitle}</h2>
        <div className="divide-y divide-[var(--border-color)] border-y border-[var(--border-color)]">
          <MoreRow title={L.more1Title} body={L.more1Body}>
            <div className="flex items-center gap-4 rounded-2xl bg-[var(--bg-secondary)] p-3 pr-5 shadow-[0_18px_40px_rgba(0,0,0,0.25)]">
              <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-md">
                {data.series[0]?.cover && <Image src={data.series[0].cover} alt="" fill sizes="56px" className="object-cover" unoptimized={skipOptimization(data.series[0].cover)} />}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)]">
                  <Bell className="h-3.5 w-3.5 origin-top animate-[wiggle_2.4s_ease-in-out_infinite]" /> {L.more1Demo}
                </div>
                <div className="mt-1 truncate font-semibold">{data.series[0]?.title}</div>
              </div>
            </div>
          </MoreRow>
          <MoreRow title={L.more2Title} body={L.more2Body}>
            <div className="group relative h-40 w-[300px]">
              {['A', 'B', 'C', 'D', 'E'].map((v, i) => {
                const src = variantCover(`de/LTB 600${v}`)
                return src ? (
                  <div
                    key={v}
                    className="absolute top-0 h-40 w-[104px] overflow-hidden rounded-lg shadow-[0_12px_28px_rgba(0,0,0,0.45)] transition-transform duration-500 group-hover:!translate-y-0"
                    style={{ left: `${i * 49}px`, transform: `translateY(${Math.abs(i - 2) * 8}px) rotate(${(i - 2) * 6}deg)`, zIndex: 5 - Math.abs(i - 2) }}
                  >
                    <Image src={src} alt="" fill sizes="104px" className="object-cover" unoptimized />
                  </div>
                ) : null
              })}
            </div>
          </MoreRow>
          <MoreRow title={L.more3Title} body={L.more3Body}>
            <div className="flex items-center gap-3 rounded-full bg-[var(--bg-secondary)] py-2 pl-4 pr-2 shadow-[0_18px_40px_rgba(0,0,0,0.25)]">
              <Heart className="h-4 w-4 text-[#FF8FB8]" fill="#FF8FB8" />
              <span className="text-sm text-[var(--text-secondary)]">colletro.com/wishlist/…</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-color)] px-3 py-1.5 text-xs font-bold text-[var(--accent-ink)]">
                <LinkIcon className="h-3.5 w-3.5" /> {L.more3Demo}
              </span>
            </div>
          </MoreRow>
        </div>
      </section>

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

      {/* Who is behind it, and who owns the rights */}
      <div className="container mx-auto max-w-3xl px-4 pb-12 text-center sm:px-6">
        <p className="text-sm text-[var(--text-secondary)]">{L.privateNote}</p>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{L.rightsNote}</p>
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

function MoreRow({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <Reveal className="grid items-center gap-6 py-10 sm:py-12 lg:grid-cols-2 lg:gap-14">
      <div>
        <h3 className="text-2xl font-bold tracking-[-0.02em] sm:text-3xl">{title}</h3>
        <p className="mt-3 max-w-lg leading-relaxed text-[var(--text-secondary)]">{body}</p>
      </div>
      <div className="flex justify-start lg:justify-center" aria-hidden="true">
        {children}
      </div>
    </Reveal>
  )
}

function SampleVolume({ sample, labels }: { sample: NonNullable<LandingData['sample']>; labels: { label: string; more: string; pages: string } }) {
  return (
    <div className="flex gap-5">
      {sample.cover && (
        <div className="relative hidden aspect-[2/3] w-32 shrink-0 self-start overflow-hidden rounded-lg shadow-[0_18px_40px_rgba(0,0,0,0.4)] sm:block">
          <Image src={sample.cover} alt="" fill sizes="128px" className="object-cover" unoptimized={skipOptimization(sample.cover)} />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="mb-3 text-sm font-semibold text-[var(--text-secondary)]">
          {labels.label} {sample.number}
        </div>
        <ol className="space-y-3">
          {sample.stories.map((st, i) => (
            <li key={i} className="rounded-xl bg-[var(--bg-primary)] px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate font-semibold">{st.title}</span>
                {st.pages && (
                  <span className="shrink-0 text-xs text-[var(--text-muted)]">
                    {st.pages} {labels.pages}
                  </span>
                )}
              </div>
              {st.people.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-x-3 text-sm">
                  {st.people.map((p) => (
                    <Link key={p.code} href={`/people/${encodeURIComponent(p.code)}`} className="text-[var(--accent-text)] hover:underline">
                      {p.name}
                    </Link>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ol>
        {sample.storyCount > sample.stories.length && (
          <div className="mt-3 text-sm text-[var(--text-muted)]">
            + {sample.storyCount - sample.stories.length} {labels.more}
          </div>
        )}
      </div>
    </div>
  )
}
