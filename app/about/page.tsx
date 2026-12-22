import type { Metadata } from 'next'
import Link from 'next/link'
import { CupSoda, ExternalLink } from 'lucide-react'
import AppShell from '@/components/AppShell'
import { PageHeader } from '@/components/ui/page-header'
import FeedbackButton from '@/components/info/FeedbackButton'
import { btn } from '@/components/ui/button-styles'
import { getLocale } from '@/lib/i18n/server'
import { infoContent } from '@/lib/info-content'
import BackLink from '@/components/ui/BackLink'

export async function generateMetadata(): Promise<Metadata> {
  const A = infoContent(await getLocale()).about
  return { title: A.title, description: A.lead }
}

export default async function AboutPage() {
  const A = infoContent(await getLocale()).about
  return (
    <AppShell>
      <BackLink />
      <PageHeader eyebrow={A.eyebrow} title={A.title} description={A.lead} />

      <div className="max-w-3xl space-y-14 pb-16">
        <section>
          <h2 className="mb-4 text-2xl font-bold tracking-[-0.02em]">{A.storyTitle}</h2>
          <div className="space-y-4 text-lg leading-relaxed text-[var(--text-secondary)]">
            {A.story.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </section>

        <section id="ki" className="scroll-mt-24">
          <h2 className="mb-4 text-2xl font-bold tracking-[-0.02em]">{A.aiTitle}</h2>
          <div className="space-y-4 leading-relaxed text-[var(--text-secondary)]">
            {A.ai.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-5 text-2xl font-bold tracking-[-0.02em]">{A.whatTitle}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {A.what.map((w) => (
              <div key={w.title} className="rounded-2xl bg-[var(--bg-secondary)] p-5">
                <h3 className="font-semibold">{w.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">{w.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-2xl font-bold tracking-[-0.02em]">{A.sourcesTitle}</h2>
          <p className="mb-5 text-[var(--text-secondary)]">{A.sourcesLead}</p>
          <ul className="divide-y divide-[var(--border-color)] border-y border-[var(--border-color)]">
            {A.sources.map((s) => (
              <li key={s.name} className="py-4">
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold hover:text-[var(--accent-text)]">
                  {s.name}
                  <ExternalLink className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                </a>
                <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">{s.body}</p>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-sm text-[var(--text-muted)]">{A.rights}</p>
        </section>

        <section className="rounded-[24px] bg-[var(--bg-secondary)] p-6 sm:p-8">
          <h2 className="text-2xl font-bold tracking-[-0.02em]">{A.supportTitle}</h2>
          <p className="mt-2 max-w-xl leading-relaxed text-[var(--text-secondary)]">{A.supportBody}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <a href="https://buymeacoffee.com/henske" target="_blank" rel="noopener noreferrer" className={btn.primary}>
              <CupSoda className="h-4 w-4" />
              {A.tip}
            </a>
            <FeedbackButton label={A.feedback} />
            <Link href="/help" className={btn.ghost}>
              {A.helpLink}
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  )
}
