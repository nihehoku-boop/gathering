import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ExternalLink } from 'lucide-react'
import AppShell from '@/components/AppShell'
import BackLink from '@/components/ui/BackLink'
import CreditLine from '@/components/series/CreditLine'
import InducksCredit from '@/components/series/InducksCredit'
import { prisma } from '@/lib/prisma'
import { creditsFor } from '@/lib/inducks-queries'
import { unstable_cache } from 'next/cache'
import { characterHref, characterName, codeToSlug, inducksStoryUrl, splitVariant, storyHref } from '@/lib/inducks-shared'
import { getLocale } from '@/lib/i18n/server'
import JsonLd, { breadcrumbs } from '@/components/JsonLd'
import { siteUrl } from '@/lib/sitemap-base'
import { getMessages } from '@/lib/i18n/messages'

type Props = { params: Promise<{ code: string }> }

const loadStory = unstable_cache(async (code: string) => prisma.inducksStory.findUnique({ where: { code } }), ['story-v1'], { revalidate: 86400, tags: ['inducks'] })
const load = (raw: string) => loadStory(decodeURIComponent(raw))

/** Credits, characters and issues of one story; Inducks data, cached for a day and cleared by the import */
const storyPageData = unstable_cache(
  async (code: string) => {
    const [credits, appearances, entries] = await Promise.all([
      creditsFor([code]),
      prisma.inducksAppearance.findMany({ where: { storyCode: code }, select: { characterCode: true } }),
      prisma.inducksEntry.findMany({ where: { storyCode: code }, select: { issueCode: true, title: true } }),
    ])
    const characters = (await prisma.inducksCharacter.findMany({
      where: { code: { in: appearances.map((a: { characterCode: string }) => a.characterCode) } },
      orderBy: { storyCount: 'desc' },
    })) as { code: string; name: string; nameDe: string | null }[]
    const issues = (await prisma.inducksIssue.findMany({
      where: { code: { in: entries.map((e: { issueCode: string }) => e.issueCode) } },
      select: { code: true, number: true, date: true, publication: { select: { code: true, title: true } } },
    })) as { code: string; number: string; date: string | null; publication: { code: string; title: string } }[]
    issues.sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'))
    // Plain arrays: the data cache stores JSON, so no Maps
    return {
      credits: credits.get(code) ?? [],
      characters,
      issues,
      titles: entries.map((e: { issueCode: string; title: string | null }) => [e.issueCode, e.title] as [string, string | null]),
    }
  },
  ['story-page-v1'],
  { revalidate: 86400, tags: ['inducks'] }
)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const story = await load((await params).code).catch(() => null)
  const de = (await getLocale()) === 'de'
  if (!story) return { title: de ? 'Geschichte' : 'Story' }
  const title = story.title || story.originalTitle || story.code
  return {
    title,
    description: de
      ? `${title}: Wer die Geschichte gezeichnet und geschrieben hat, welche Figuren mitspielen und in welchen deutschen Heften sie erschienen ist.`
      : `${title}: who made it, which characters appear and in which German issues it was printed.`,
    alternates: { canonical: storyHref(story.code) },
  }
}

export default async function StoryPage({ params }: Props) {
  const story = await load((await params).code)
  if (!story) notFound()
  const locale = await getLocale()
  const messages = getMessages(locale)
  const T = messages.stories

  const { credits, characters, issues, titles } = await storyPageData(story.code)
  const titleIn = new Map<string, string | null>(titles)

  const heading = story.title || story.originalTitle || story.code
  return (
    <AppShell>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ComicStory',
          name: heading,
          ...(story.originalTitle && story.originalTitle !== heading ? { alternateName: story.originalTitle } : {}),
          url: `${siteUrl()}${storyHref(story.code)}`,
          sameAs: [inducksStoryUrl(story.code)],
          ...(characters.length ? { character: characters.slice(0, 12).map((c) => ({ '@type': 'Person', name: characterName(c, locale) })) } : {}),
        }}
      />
      <BackLink fallback="/series" />
      <header className="mb-8">
        <div className="mb-2 text-sm text-[var(--text-secondary)]">{story.kind === 'c' ? T.coverDrawing : T.story}</div>
        <h1 className="break-words text-[32px] font-extrabold leading-[1.04] tracking-[-0.03em] text-[var(--text-primary)] sm:text-[44px]">{heading}</h1>
        <p className="mt-2 text-[var(--text-secondary)]">
          {[
            story.originalTitle && story.originalTitle !== heading ? `${T.originalTitle}: ${story.originalTitle}` : null,
            story.firstDate ? `${T.firstPublished}: ${story.firstDate.slice(0, 4)}` : null,
            story.pages ? T.pages.replace('{n}', String(story.pages)) : null,
          ]
            .filter(Boolean)
            .join(', ')}
        </p>
        <CreditLine credits={credits} className="!mt-3 !text-sm" />
        <a href={inducksStoryUrl(story.code)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] underline-offset-2 hover:text-[var(--text-primary)] hover:underline">
          {T.moreOnInducks}
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </header>

      {characters.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-bold text-[var(--text-primary)]">{T.characters}</h2>
          <div className="flex flex-wrap gap-2">
            {characters.slice(0, 40).map((c) => (
              <Link key={c.code} href={characterHref(c.code)} className="rounded-full bg-[var(--bg-secondary)] px-3 py-1.5 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]">
                {characterName(c, locale)}
              </Link>
            ))}
            {characters.length > 40 && <span className="px-2 py-1.5 text-sm text-[var(--text-muted)]">{T.moreCharacters.replace('{n}', String(characters.length - 40))}</span>}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-lg font-bold text-[var(--text-primary)]">
          {T.germanPrintings} <span className="font-normal text-[var(--text-muted)]">{issues.length}</span>
        </h2>
        <ul className="divide-y divide-[var(--border-color)] overflow-hidden rounded-2xl bg-[var(--bg-secondary)]">
          {issues.map((i) => (
            <li key={i.code}>
              <Link href={`/series/${codeToSlug(i.publication.code)}`} className="flex gap-4 px-4 py-3 hover:bg-[var(--bg-tertiary)]">
                <span className="w-12 shrink-0 font-display text-sm font-bold tabular-nums text-[var(--text-muted)]">{i.date?.slice(0, 4) ?? ''}</span>
                <span className="min-w-0">
                  <span className="text-[var(--text-primary)]">
                    {i.publication.title} {splitVariant(i.number).base}
                  </span>
                  {titleIn.get(i.code) && <span className="block text-xs text-[var(--text-secondary)]">{titleIn.get(i.code)}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <InducksCredit className="mt-8" />
    </AppShell>
  )
}
