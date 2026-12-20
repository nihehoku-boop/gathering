import { Metadata } from 'next'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import Sidebar from '@/components/Sidebar'
import Navbar from '@/components/Navbar'
import BackLink from '@/components/ui/BackLink'

export const metadata: Metadata = {
  title: 'Impressum - Colletro',
  description: 'Legal notice and provider information for Colletro',
}

export default function ImpressumPage() {
  return (
    <>
      <Sidebar />
      <Navbar />
      <div className="min-h-screen bg-[var(--bg-primary)] lg:ml-64">
        <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-7 sm:px-8 lg:px-10">
          <BackLink />
          <div className="mb-8">
            <h1 className="text-[34px] font-extrabold leading-[1.02] tracking-[-0.03em] text-[var(--text-primary)] sm:text-[46px] mb-2">Impressum</h1>
            <p className="text-[var(--text-secondary)]">Legal notice / Angaben gemäß § 5 TMG</p>
          </div>

          <div className="prose prose-invert max-w-none space-y-6 text-[var(--text-primary)]">
            <section>
              <h2 className="text-2xl font-semibold text-[var(--text-primary)] mb-4">Provider / Responsible for content</h2>
              <p className="text-[var(--text-secondary)] leading-relaxed">
                <strong className="text-[var(--text-primary)]">Nico Hennecke</strong>
                <br />
                Email: <a href="mailto:nico@hennecke.email" className="text-[var(--accent-text)] hover:underline">nico@hennecke.email</a>
              </p>
              <p className="text-[var(--text-secondary)] leading-relaxed mt-3">
                Full postal address can be provided on request. Please contact us at the email address above if you need it for legal or data protection purposes.
              </p>
              <p className="text-[var(--text-secondary)] text-sm mt-2 italic">
                Die vollständige Postanschrift kann bei Bedarf angefragt werden. Bitte kontaktieren Sie uns unter der oben genannten E-Mail-Adresse, wenn Sie diese für rechtliche oder datenschutzrechtliche Zwecke benötigen.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-[var(--text-primary)] mb-4">Contact for data protection</h2>
              <p className="text-[var(--text-secondary)] leading-relaxed">
                For questions about data protection, to exercise your rights (access, rectification, erasure, etc.), or to contact our data protection contact, please use:{' '}
                <a href="mailto:nico@hennecke.email" className="text-[var(--accent-text)] hover:underline">nico@hennecke.email</a>.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-[var(--text-primary)] mb-4">Disclaimer / Haftungsausschluss</h2>
              <p className="text-[var(--text-secondary)] leading-relaxed">
                The contents of this website were created with care. We do not guarantee that the content is complete, correct, or up to date. As a service provider we are responsible for our own content on these pages; we are not obliged to monitor transmitted or stored third-party information or to investigate circumstances that indicate illegal activity.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-[var(--text-primary)] mb-4">Links</h2>
              <p className="text-[var(--text-secondary)] leading-relaxed">
                Our site may contain links to external websites. We have no influence over their content and do not adopt it. The respective provider is responsible for the content of linked pages.
              </p>
            </section>
          </div>

          <div className="mt-12 pt-8 border-t border-[var(--border-hover)]">
            <p className="text-sm text-[var(--text-secondary)]">
              <Link href="/privacy" className="text-[var(--accent-text)] hover:underline">Privacy Policy</Link>
              {' · '}
              <Link href="/cookies" className="text-[var(--accent-text)] hover:underline">Cookie Policy</Link>
              {' · '}
              <Link href="/terms" className="text-[var(--accent-text)] hover:underline">Terms of Service</Link>
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
