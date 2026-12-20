import type { Metadata } from 'next'
import AppShell from '@/components/AppShell'
import { PageHeader } from '@/components/ui/page-header'
import NameDirectory from '@/components/series/NameDirectory'
import InducksCredit from '@/components/series/InducksCredit'
import { prisma } from '@/lib/prisma'
import { characterHref, characterName } from '@/lib/inducks-shared'
import { getLocale } from '@/lib/i18n/server'
import { getMessages } from '@/lib/i18n/messages'

type Props = { searchParams: Promise<{ q?: string }> }

export async function generateMetadata(): Promise<Metadata> {
  const T = getMessages(await getLocale()).stories
  return { title: T.charactersTitle, description: T.charactersDescription }
}

export default async function CharactersPage({ searchParams }: Props) {
  const q = ((await searchParams).q ?? '').trim().slice(0, 60)
  const locale = await getLocale()
  const T = getMessages(locale).stories
  const people = (await prisma.inducksCharacter.findMany({
    where: q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { nameDe: { contains: q, mode: 'insensitive' } }] } : undefined,
    orderBy: { storyCount: 'desc' },
    take: 300,
  })) as { code: string; name: string; nameDe: string | null; storyCount: number }[]
  return (
    <AppShell>
      <PageHeader eyebrow={T.explore} title={T.charactersTitle} description={T.charactersDescription} />
      <NameDirectory
        items={people.map((p) => ({ code: p.code, storyCount: p.storyCount, name: characterName(p, locale), sub: characterName(p, locale) !== p.name ? p.name : null }))}
        hrefOf={characterHref}
        countLabel={T.storyCount}
        query={q}
        searchLabel={T.searchCharacters}
        emptyLabel={T.noMatch}
        locale={locale}
      />
      <InducksCredit className="mt-8" />
    </AppShell>
  )
}
