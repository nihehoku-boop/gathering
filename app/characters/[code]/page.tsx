import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import AppShell from '@/components/AppShell'
import StoryList from '@/components/series/StoryList'
import StoryExplorer from '@/components/series/StoryExplorer'
import ProfileChips from '@/components/series/ProfileChips'
import InducksCredit from '@/components/series/InducksCredit'
import { prisma } from '@/lib/prisma'
import { characterPageData } from '@/lib/inducks-profile'
import { characterHref, characterName, codeToSlug, personHref, inducksCharacterUrl } from '@/lib/inducks-shared'
import { getLocale } from '@/lib/i18n/server'
import JsonLd, { breadcrumbs } from '@/components/JsonLd'
import { siteUrl } from '@/lib/sitemap-base'
import { getMessages } from '@/lib/i18n/messages'

type Props = { params: Promise<{ code: string }> }

const load = async (raw: string) => prisma.inducksCharacter.findUnique({ where: { code: decodeURIComponent(raw) } })

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const character = await load((await params).code).catch(() => null)
  const locale = await getLocale()
  const de = locale === 'de'
  if (!character) return { title: de ? 'Figur' : 'Character' }
  const name = characterName(character, locale)
  const n = character.storyCount.toLocaleString(de ? 'de-DE' : 'en-GB')
  return {
    title: name,
    description: de
      ? `${name}: ${n} Geschichten in deutschen Disney-Comics, mit den Heften, Zeichnern und Figuren drumherum.`
      : `${name}: ${n} stories in German Disney comics, with the issues, artists and characters around them.`,
    alternates: { canonical: characterHref(character.code) },
  }
}

export default async function CharacterPage({ params }: Props) {
  const character = await load((await params).code)
  if (!character) notFound()
  const locale = await getLocale()
  const messages = getMessages(locale)
  const T = messages.stories
  const P = T.profile

  const { data, others, artists } = await characterPageData(character.code)
  const { from, to } = data.years
  const name = characterName(character, locale)

  return (
    <AppShell>
      <JsonLd data={breadcrumbs(siteUrl(), [['Colletro', '/'], [T.charactersTitle, '/characters'], [name, characterHref(character.code)]])} />
      <Link href="/characters" className="mb-4 inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
        <ArrowLeft className="h-4 w-4" />
        {T.charactersTitle}
      </Link>
      <header className="mb-8">
        <h1 className="break-words text-[32px] font-extrabold leading-[1.04] tracking-[-0.03em] text-[var(--text-primary)] sm:text-[44px]">{name}</h1>
        <p className="mt-2 text-[var(--text-secondary)]">
          {[
            name !== character.name ? character.name : null,
            T.storyCount.replace('{n}', character.storyCount.toLocaleString(locale)),
            from ? (from === to ? P.activeOne.replace('{year}', from) : P.active.replace('{from}', from).replace('{to}', to ?? from)) : null,
          ]
            .filter(Boolean)
            .join(', ')}
        </p>
        <a href={inducksCharacterUrl(character.code)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] underline-offset-2 hover:text-[var(--text-primary)] hover:underline">
          {T.moreOnInducks}
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </header>

      <div className="mb-10 grid grid-cols-1 gap-3 md:grid-cols-3">
        <ProfileChips
          title={P.inSeries}
          locale={locale}
          items={data.series.slice(0, 6).map((s) => ({ key: s.code, href: `/series/${codeToSlug(s.code)}`, label: s.title, n: s.n }))}
        />
        <ProfileChips
          title={P.coCharacters}
          locale={locale}
          items={others.slice(0, 6).map((c) => ({ key: c.code, href: characterHref(c.code), label: characterName(c, locale), n: c.n }))}
        />
        <ProfileChips title={P.drawnBy} locale={locale} items={artists.slice(0, 6).map((p) => ({ key: p.code, href: personHref(p.code), label: p.name, n: p.n }))} />
      </div>

      {data.top.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-3 text-lg font-bold text-[var(--text-primary)]">{P.mostPrinted}</h2>
          <StoryList stories={data.top} messages={messages} />
        </section>
      )}

      <StoryExplorer scope={{ character: character.code }} decades={data.decades} series={data.series} />
      <InducksCredit className="mt-8" />
    </AppShell>
  )
}
