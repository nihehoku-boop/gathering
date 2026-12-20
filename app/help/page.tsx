import type { Metadata } from 'next'
import { ChevronDown } from 'lucide-react'
import AppShell from '@/components/AppShell'
import { PageHeader } from '@/components/ui/page-header'
import FeedbackButton from '@/components/info/FeedbackButton'
import { getLocale } from '@/lib/i18n/server'
import { infoContent } from '@/lib/info-content'
import BackLink from '@/components/ui/BackLink'

export async function generateMetadata(): Promise<Metadata> {
  const H = infoContent(await getLocale()).help
  return { title: H.title, description: H.lead }
}

export default async function HelpPage() {
  const H = infoContent(await getLocale()).help
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: H.topics.flatMap((t) => t.questions).map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  }
  return (
    <AppShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <BackLink />
      <PageHeader eyebrow={H.eyebrow} title={H.title} description={H.lead} />

      <nav className="mb-10 flex flex-wrap gap-2" aria-label={H.title}>
        {H.topics.map((t) => (
          <a key={t.id} href={`#${t.id}`} className="rounded-full bg-[var(--bg-secondary)] px-4 py-2 text-sm font-semibold smooth-transition hover:bg-[var(--bg-tertiary)]">
            {t.title}
          </a>
        ))}
      </nav>

      <div className="max-w-3xl space-y-12 pb-10">
        {H.topics.map((t) => (
          <section key={t.id} id={t.id} className="scroll-mt-24">
            <h2 className="mb-3 text-2xl font-bold tracking-[-0.02em]">{t.title}</h2>
            <div className="divide-y divide-[var(--border-color)] border-y border-[var(--border-color)]">
              {t.questions.map((item) => (
                <details key={item.q} className="group py-1">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3 font-semibold [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="pb-4 pr-8 leading-relaxed text-[var(--text-secondary)]">{item.a}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>

      <section className="mb-16 max-w-3xl rounded-[24px] bg-[var(--bg-secondary)] p-6 sm:p-8">
        <h2 className="text-xl font-bold">{H.stillTitle}</h2>
        <p className="mt-1.5 text-[var(--text-secondary)]">{H.stillBody}</p>
        <div className="mt-4">
          <FeedbackButton label={H.feedback} />
        </div>
      </section>
    </AppShell>
  )
}
