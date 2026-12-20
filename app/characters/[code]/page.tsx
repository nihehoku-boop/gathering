import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import AppShell from '@/components/AppShell'
import StoryList from '@/components/series/StoryList'
import InducksCredit from '@/components/series/InducksCredit'
import { prisma } from '@/lib/prisma'
import { storiesWithCredits } from '@/lib/inducks-queries'
import { characterName } from '@/lib/inducks-shared'
import { getLocale } from '@/lib/i18n/server'
import { getMessages } from '@/lib/i18n/messages'

type Props = { params: Promise<{ code: string }> }
const LIMIT = 200

const load = async (raw: string) => prisma.inducksCharacter.findUnique({ where: { code: decodeURIComponent(raw) } })

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const character = await load((await params).code).catch(() => null)
  if (!character) return { title: 'Character' }
  const name = characterName(character, await getLocale())
  return { title: name, description: `${name}: ${character.storyCount} stories in German Disney comics.` }
}

export default async function CharacterPage({ params }: Props) {
  const character = await load((await params).code)
  if (!character) notFound()
  const locale = await getLocale()
  const messages = getMessages(locale)
  const T = messages.stories

  const appearances = (await prisma.inducksAppearance.findMany({ where: { characterCode: character.code }, select: { storyCode: true } })) as { storyCode: string }[]
  const stories = await storiesWithCredits(appearances.map((a) => a.storyCode), LIMIT)

  return (
    <AppShell>
      <Link href="/characters" className="mb-4 inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
        <ArrowLeft className="h-4 w-4" />
        {T.charactersTitle}
      </Link>
      <header className="mb-8">
        <h1 className="break-words text-[32px] font-extrabold leading-[1.04] tracking-[-0.03em] text-[var(--text-primary)] sm:text-[44px]">{characterName(character, locale)}</h1>
        <p className="mt-2 text-[var(--text-secondary)]">{characterName(character, locale) !== character.name ? `${character.name}, ` : ''}{T.storyCount.replace('{n}', character.storyCount.toLocaleString(locale))}</p>
      </header>
      <h2 className="mb-3 text-lg font-bold text-[var(--text-primary)]">{T.topStories}</h2>
      <StoryList stories={stories} messages={messages} />
      <InducksCredit className="mt-8" />
    </AppShell>
  )
}
