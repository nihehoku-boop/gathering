import type { Metadata } from 'next'
import Link from 'next/link'
import AppShell from '@/components/AppShell'
import { PageHeader } from '@/components/ui/page-header'
import SeriesCatalog from '@/components/series/SeriesCatalog'
import { getLocale } from '@/lib/i18n/server'
import { getMessages } from '@/lib/i18n/messages'

export async function generateMetadata(): Promise<Metadata> {
  const S = getMessages(await getLocale()).series
  return { title: S.title, description: S.description }
}

export default async function SeriesPage() {
  const S = getMessages(await getLocale()).series
  return (
    <AppShell>
      <PageHeader eyebrow={S.eyebrow} title={S.title} description={S.description} />
      <SeriesCatalog />
      <p className="mt-10 text-sm text-[var(--text-muted)]">
        <Link href="/recommended" className="underline underline-offset-2 hover:text-[var(--text-primary)]">
          {S.moreLists}
        </Link>
      </p>
    </AppShell>
  )
}
