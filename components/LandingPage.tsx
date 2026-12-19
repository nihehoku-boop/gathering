'use client'

import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { ArrowRight, Sparkles, ChevronDown, ChevronDown as ArrowDown, Library, ListChecks, Target, Heart, Check } from 'lucide-react'
import LogoIcon from './LogoIcon'
import Link from 'next/link'
import Image from 'next/image'
import { COLLECT_PAGES } from '@/lib/collect-pages'

export default function LandingPage() {
  const router = useRouter()
  const { data: session } = useSession()

  const handleGetStarted = () => {
    if (session) {
      router.push('/')
    } else {
      router.push('/auth/signin')
    }
  }

  const features = [
    {
      icon: Library,
      title: 'Every collection in one place',
      description: 'Books, comics, films, trading cards, coins. Each collection gets its own cover grid, so you see the shelf, not a spreadsheet.',
      details: ['As many collections as you like', 'Custom fields, tags and folders', 'Import from CSV, export any time', 'Works on your phone'],
      screenshot: '/screenshots/my trove.png',
      imageSide: 'right' as const,
    },
    {
      icon: ListChecks,
      title: 'Start from a ready-made list',
      description: 'Pick a complete checklist for a series or set and skip the typing. Then you only tick off what you already own.',
      details: ['Every volume or card already listed', 'Covers included where we have them', 'Updates when the series grows', 'Lists shared by other collectors'],
      screenshot: '/screenshots/community collections.png',
      imageSide: 'left' as const,
    },
    {
      icon: Target,
      title: 'Know what is missing',
      description: 'A percentage and a tally strip for every collection, and a Missing filter that shows only the gaps.',
      details: ['Progress for each collection and overall', 'Filter by owned or missing', 'Search by name or number', 'Statistics and achievements'],
      screenshot: '/screenshots/statistics.png',
      imageSide: 'right' as const,
    },
    {
      icon: Heart,
      title: 'Take the wishlist hunting',
      description: 'Put missing items on your wishlist, grouped by collection. Share the link before a birthday or open it at the next fair.',
      details: ['One tap from missing to wishlist', 'Share it with a private link', 'Tick it off when you find it', 'Your owned items stay private'],
      screenshot: '/screenshots/my wishlist.png',
      imageSide: 'left' as const,
    },
  ]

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
              {!session && (
                <>
                  <Link 
                    href="/auth/signin"
                    className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] smooth-transition text-xs sm:text-sm font-medium hidden sm:block"
                  >
                    Sign In
                  </Link>
                  <Button
                    onClick={handleGetStarted}
                    className="bg-[var(--accent-color)] hover:bg-[var(--accent-color-hover)] text-[var(--accent-ink)] smooth-transition rounded-full px-3 sm:px-5 lg:px-6 text-xs sm:text-sm py-1.5 sm:py-2 lg:py-2.5 whitespace-nowrap"
                  >
                    Get Started
                  </Button>
                </>
              )}
              {session && (
                <Button
                  onClick={handleGetStarted}
                  className="bg-[var(--accent-color)] hover:bg-[var(--accent-color-hover)] text-[var(--accent-ink)] smooth-transition rounded-full px-3 sm:px-5 lg:px-6 text-xs sm:text-sm py-1.5 sm:py-2 lg:py-2.5 whitespace-nowrap"
                >
                  My collections
                </Button>
              )}
            </div>
          </div>
        </nav>

        {/* Hero Content - Split Layout */}
        <div className="relative z-10 container mx-auto px-4 sm:px-6 lg:px-20 pt-24 sm:pt-32 lg:pt-0 pb-4 sm:py-8 lg:py-32 overflow-hidden min-h-[calc(100vh-80px)] sm:min-h-auto flex flex-col justify-center">
          <div className="grid lg:grid-cols-2 gap-6 sm:gap-8 lg:gap-16 items-center max-w-7xl mx-auto">
            {/* Text Side */}
            <div className="text-center lg:text-left order-2 lg:order-1">
              <h1 className="text-[40px] sm:text-5xl md:text-6xl lg:text-7xl font-extrabold mb-4 sm:mb-5 lg:mb-6 leading-[1.02] tracking-[-0.035em] px-2 sm:px-0 text-[var(--text-primary)]">
                Know exactly what&rsquo;s still{' '}
                <span className="whitespace-nowrap rounded-lg bg-[var(--accent-color)] px-2 text-[var(--accent-ink)] [box-decoration-break:clone]">missing.</span>
              </h1>
              <p className="text-base sm:text-lg lg:text-xl text-[var(--text-secondary)] mb-6 sm:mb-7 lg:mb-8 leading-relaxed max-w-xl mx-auto lg:mx-0 px-2 sm:px-0">
                Catalog books, comics, films, cards and coins. See every cover, tick off what you own, and take the gaps with you when you go hunting.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 lg:gap-4 justify-center lg:justify-start px-2 sm:px-0">
              <Button
                onClick={handleGetStarted}
                size="lg"
                className="bg-[var(--accent-color)] hover:bg-[var(--accent-color-hover)] text-[var(--accent-ink)] text-sm sm:text-base lg:text-lg px-5 sm:px-7 lg:px-8 py-3 sm:py-5 lg:py-6 rounded-full smooth-transition group w-full sm:w-auto"
              >
                  {session ? 'Go to your collections' : 'Start a collection'}
                <ArrowRight className="ml-2 h-4 w-4 sm:h-5 sm:w-5 lg:h-5 lg:w-5 group-hover:translate-x-1 smooth-transition" />
              </Button>
              {!session && (
                <Link href="/auth/signin" className="w-full sm:w-auto">
                  <Button
                    variant="outline"
                    size="lg"
                    className="border-[var(--border-hover)] text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] text-sm sm:text-base lg:text-lg px-5 sm:px-7 lg:px-8 py-3 sm:py-5 lg:py-6 rounded-full smooth-transition w-full sm:w-auto"
                  >
                    Sign In
                  </Button>
                </Link>
              )}
              </div>
            </div>

            {/* Product preview: a collection as the app shows it */}
            <div className="order-1 mb-4 flex justify-center sm:mb-5 lg:order-2 lg:mb-0" aria-hidden="true">
              <HeroPreview />
            </div>
          </div>
          {/* Scroll Indicator - Only visible on mobile */}
          <div className="flex justify-center mt-8 sm:mt-0 lg:hidden">
            <div className="flex flex-col items-center gap-2">
              <span className="text-xs text-[var(--text-secondary)] mb-1">Scroll to explore</span>
              <ChevronDown className="h-6 w-6 text-[var(--accent-text)]" />
            </div>
          </div>
        </div>
      </div>

      {/* Feature Sections - Continuous Flow */}
      <div className="relative">
        {features.map((feature, index) => (
          <section
            key={index}
            className="py-12 sm:py-16 lg:py-32 relative"
          >
            <div className="container mx-auto px-4 sm:px-6 lg:px-20">
              <div className="grid lg:grid-cols-2 gap-8 sm:gap-12 lg:gap-16 items-center max-w-7xl mx-auto">
                {/* Image Side */}
                <div
                  className={
                    feature.imageSide === 'left'
                      ? 'order-2 lg:order-1 lg:col-start-1'
                      : 'order-2 lg:order-2 lg:col-start-2'
                  }
                >
                  <div style={{ perspective: '1000px' }} className="hidden lg:block">
                    <div className="relative rounded-2xl overflow-hidden border border-[var(--border-color)] bg-[var(--bg-secondary)] shadow-2xl transform-gpu transition-transform duration-300 hover:scale-105" style={{
                      transform: feature.imageSide === 'left' 
                        ? 'perspective(1000px) rotateY(5deg) rotateX(2deg) translateZ(20px)'
                        : 'perspective(1000px) rotateY(-5deg) rotateX(2deg) translateZ(20px)',
                    }}>
                      <div className="aspect-video">
                        <Image
                          src={feature.screenshot}
                          alt={feature.title}
                          width={800}
                          height={600}
                          className="w-full h-full object-cover"
                          priority={index < 2}
                        />
                      </div>
                    </div>
                  </div>
                  {/* Mobile: Simpler version without 3D effect */}
                  <div className="lg:hidden">
                    <div className="relative rounded-xl overflow-hidden border border-[var(--border-color)] bg-[var(--bg-secondary)] shadow-xl">
                      <div className="aspect-video">
                        <Image
                          src={feature.screenshot}
                          alt={feature.title}
                          width={800}
                          height={600}
                          className="w-full h-full object-cover"
                          priority={index < 2}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Text Side */}
                <div
                  className={
                    feature.imageSide === 'left'
                      ? 'order-1 lg:order-2 lg:col-start-2'
                      : 'order-1 lg:order-1 lg:col-start-1'
                  }
                >
                  <div className="max-w-xl mx-auto lg:mx-0 px-2 sm:px-0">
                    {/* Title with Icon Next to It */}
                    <div className="flex items-center gap-3 sm:gap-4 mb-3 sm:mb-4">
                      <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-color)] text-[var(--accent-ink)] sm:h-14 sm:w-14">
                        <feature.icon className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={2.2} />
                      </span>
                      <h2 className="text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-bold text-[var(--text-primary)] leading-tight">
                        {feature.title}
                      </h2>
                    </div>

                    {/* Description */}
                    <p className="text-base sm:text-lg lg:text-xl text-[var(--text-secondary)] mb-6 sm:mb-8 leading-relaxed">
                      {feature.description}
                    </p>

                    {/* Details List */}
                    <ul className="space-y-2 sm:space-y-3">
                      {feature.details.map((detail, detailIndex) => (
                        <li key={detailIndex} className="flex items-start gap-2 sm:gap-3">
                          <div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[var(--accent-color)] flex-shrink-0"></div>
                          <span className="text-[var(--text-secondary)] text-sm sm:text-base lg:text-lg">{detail}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </section>
        ))}
      </div>

      {/* FAQ Section */}
      <div className="relative py-12 sm:py-16 lg:py-32 z-10">
        <div className="container mx-auto px-4 sm:px-6 lg:px-20">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-8 sm:mb-12 animate-fade-in">
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-3 sm:mb-4 text-[var(--text-primary)]">
                Questions?
              </h2>
              <p className="text-lg sm:text-xl text-[var(--text-secondary)]">
                We've got answers
              </p>
            </div>

            <div className="space-y-4">
              {[
                {
                  question: "Is Colletro really free?",
                  answer: "Yes! Colletro is completely free to use. You can create unlimited collections, add as many items as you want, and enjoy all the core features without paying a cent. We believe everyone should be able to organize their collections without breaking the bank."
                },
                {
                  question: "What kinds of collections can I track?",
                  answer: "Pretty much anything! Books, comics, trading cards, vinyl records, movies, video games, collectibles, artwork — if you collect it, you can track it. We've got templates for the most popular collection types, plus you can create custom fields for anything unique to your collection."
                },
                {
                  question: "Can I share my collections with others?",
                  answer: "Absolutely! You can share individual collections via private links, or share them with the community. You control what's public and what stays private. It's a great way to show off your collection or get recommendations from fellow collectors."
                },
                {
                  question: "What if I want to export my data?",
                  answer: "No worries! You can export your collections as CSV files anytime. Your data belongs to you, and we want to make sure you can take it with you whenever you need it. We're also working on additional export formats."
                },
                {
                  question: "Do you have a mobile app?",
                  answer: "Not yet, but Colletro works great on mobile browsers! The site is fully responsive, so you can manage your collections from your phone or tablet. A native mobile app might come in the future if there's enough interest."
                },
                {
                  question: "How do you keep my data safe?",
                  answer: "Security is super important to us. We use industry-standard encryption, secure authentication, and regular backups. Your collections are private by default, and you have full control over what you share. We take your privacy seriously."
                }
              ].map((faq, index) => (
                <details
                  key={index}
                  className="group bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl overflow-hidden smooth-transition hover:border-[var(--accent-color)]/30 animate-fade-up"
                  style={{
                    animationDelay: `${index * 0.1}s`,
                    animationFillMode: 'both',
                  }}
                >
                  <summary className="flex items-center justify-between p-4 sm:p-6 cursor-pointer list-none text-[var(--text-primary)] font-medium text-base sm:text-lg smooth-transition hover:text-[var(--accent-text)]">
                    <span className="pr-4">{faq.question}</span>
                    <ChevronDown className="h-4 w-4 sm:h-5 sm:w-5 text-[var(--text-secondary)] group-open:rotate-180 smooth-transition flex-shrink-0" />
                  </summary>
                  <div className="px-4 sm:px-6 pb-4 sm:pb-6 text-[var(--text-secondary)] leading-relaxed faq-answer text-sm sm:text-base">
                    {faq.answer}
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
              Ready to get started?
            </h2>
            <p className="text-base sm:text-lg lg:text-xl text-[var(--text-secondary)] mb-6 sm:mb-8 max-w-2xl mx-auto px-2 sm:px-0">
                  Join Colletro today and start organizing your collections
            </p>
            <Button
              onClick={handleGetStarted}
              size="lg"
              className="bg-[var(--accent-color)] hover:bg-[var(--accent-color-hover)] text-[var(--accent-ink)] text-sm sm:text-base lg:text-lg px-6 sm:px-8 py-4 sm:py-6 rounded-full smooth-transition group w-full sm:w-auto"
            >
                  {session ? 'Go to your collections' : 'Start for free'}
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
            What do you collect?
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
                Blog
              </Link>
              <Link href="/about" className="hover:text-[var(--text-primary)] smooth-transition">
                About
              </Link>
              <Link href="/help" className="hover:text-[var(--text-primary)] smooth-transition">
                Help
              </Link>
              <Link href="/impressum" className="hover:text-[var(--text-primary)] smooth-transition">
                Impressum
              </Link>
              <Link href="/terms" className="hover:text-[var(--text-primary)] smooth-transition">
                Terms
              </Link>
              <Link href="/privacy" className="hover:text-[var(--text-primary)] smooth-transition">
                Privacy
              </Link>
              <Link href="/cookies" className="hover:text-[var(--text-primary)] smooth-transition">
                Cookies
              </Link>
              <Link href="/cookies#settings" className="hover:text-[var(--text-primary)] smooth-transition">
                Cookie settings
              </Link>
              {session && (
                <>
                  <Link href="/community" className="hover:text-[var(--text-primary)] smooth-transition">
                    Community
                  </Link>
                  <Link href="/recommended" className="hover:text-[var(--text-primary)] smooth-transition">
                    Recommended
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

/** A small, static picture of a collection: covers, missing gaps and the progress number. */
function HeroPreview() {
  const tiles = [
    { n: 1, owned: true, hue: '#7C93FF' },
    { n: 2, owned: true, hue: '#FF8FB8' },
    { n: 3, owned: false },
    { n: 4, owned: true, hue: '#7FE0C4' },
    { n: 5, owned: true, hue: '#FF9A76' },
    { n: 6, owned: false },
    { n: 7, owned: true, hue: '#C3A6FF' },
    { n: 8, owned: true, hue: '#FFD45C' },
  ]
  const owned = tiles.filter((t) => t.owned).length
  const percent = Math.round((owned / tiles.length) * 100)
  return (
    <div className="w-full max-w-[460px] rotate-[1.5deg] rounded-[28px] bg-[var(--bg-secondary)] p-5 shadow-[0_30px_80px_rgba(0,0,0,0.35)] sm:p-6">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <div className="text-xs text-[var(--text-muted)]">Comics</div>
          <div className="font-display text-xl font-bold tracking-[-0.02em] text-[var(--text-primary)]">The paperback series</div>
        </div>
        <div className="font-display text-[44px] font-extrabold leading-none tracking-[-0.04em] text-[var(--text-primary)]">{percent}%</div>
      </div>
      <div className="mb-5 flex gap-[3px]">
        {tiles.map((t) => (
          <span key={t.n} className="h-2 flex-1 rounded-full" style={{ background: t.owned ? 'var(--accent-color)' : 'var(--track-color)' }} />
        ))}
      </div>
      <div className="grid grid-cols-4 gap-2.5">
        {tiles.map((t) =>
          t.owned ? (
            <div key={t.n} className="relative aspect-[2/3] overflow-hidden rounded-lg" style={{ background: t.hue }}>
              <div className="absolute inset-x-2 top-2 h-1.5 rounded-full bg-black/20" />
              <div className="absolute inset-x-2 top-5 h-1.5 w-2/3 rounded-full bg-black/15" />
              <div className="absolute bottom-2 left-2 font-display text-lg font-extrabold text-black/50">{t.n}</div>
              <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--bg-primary)] text-[var(--accent-text)]">
                <Check className="h-3 w-3" strokeWidth={3.5} />
              </span>
            </div>
          ) : (
            <div key={t.n} className="relative flex aspect-[2/3] items-center justify-center rounded-lg border-2 border-dashed border-[var(--border-hover)]">
              <span className="font-display text-lg font-extrabold text-[var(--text-muted)]">{t.n}</span>
              <span className="absolute bottom-1.5 rounded-full bg-[var(--bg-tertiary)] px-1.5 text-[10px] font-semibold text-[var(--text-secondary)]">Missing</span>
            </div>
          )
        )}
      </div>
    </div>
  )
}

