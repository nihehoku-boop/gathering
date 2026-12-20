import type { Metadata } from 'next'
import AppShell from '@/components/AppShell'
import { PageHeader } from '@/components/ui/page-header'
import NameDirectory from '@/components/series/NameDirectory'
import InducksCredit from '@/components/series/InducksCredit'
import { prisma } from '@/lib/prisma'
import { countryName } from '@/lib/inducks-queries'
import { personHref } from '@/lib/inducks-shared'
import { getLocale } from '@/lib/i18n/server'
import { getMessages } from '@/lib/i18n/messages'

type Props = { searchParams: Promise<{ q?: string }> }

export async function generateMetadata(): Promise<Metadata> {
  const T = getMessages(await getLocale()).stories
  return { title: T.peopleTitle, description: T.peopleDescription }
}

export default async function PeoplePage({ searchParams }: Props) {
  const q = ((await searchParams).q ?? '').trim().slice(0, 60)
  const locale = await getLocale()
  const T = getMessages(locale).stories
  const people = (await prisma.inducksPerson.findMany({
    where: q ? { name: { contains: q, mode: 'insensitive' } } : undefined,
    orderBy: { storyCount: 'desc' },
    take: 300,
  })) as { code: string; name: string; country: string | null; storyCount: number }[]
  return (
    <AppShell>
      <PageHeader eyebrow={T.explore} title={T.peopleTitle} description={T.peopleDescription} />
      <NameDirectory
        items={people.map((p) => ({ ...p, sub: countryName(p.country, locale) || T.unknownCountry }))}
        hrefOf={personHref}
        countLabel={T.storyCount}
        query={q}
        searchLabel={T.searchPeople}
        emptyLabel={T.noMatch}
        locale={locale}
      />
      <InducksCredit className="mt-8" />
    </AppShell>
  )
}
