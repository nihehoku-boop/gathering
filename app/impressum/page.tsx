import { Metadata } from 'next'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import Sidebar from '@/components/Sidebar'
import Navbar from '@/components/Navbar'
import BackLink from '@/components/ui/BackLink'
import { getLocale } from '@/lib/i18n/server'

export const metadata: Metadata = {
  title: 'Impressum - Colletro',
  description: 'Legal notice and provider information for Colletro',
}

const DE_368 = 'Für Fragen zum Datenschutz und um deine Rechte wahrzunehmen (Auskunft, Berichtigung, Löschung usw.), schreib bitte an:'
const DE_617 = 'Die Inhalte dieser Seite wurden mit Sorgfalt erstellt. Für Vollständigkeit, Richtigkeit und Aktualität übernehmen wir keine Gewähr. Als Diensteanbieter sind wir für eigene Inhalte auf diesen Seiten verantwortlich; wir sind nicht verpflichtet, übermittelte oder gespeicherte fremde Informationen zu überwachen oder nach Umständen zu forschen, die auf eine rechtswidrige Tätigkeit hinweisen.'
const DE_548 = 'Unsere Seite enthält Links zu externen Websites. Auf deren Inhalte haben wir keinen Einfluss und machen sie uns nicht zu eigen. Für die Inhalte verlinkter Seiten ist der jeweilige Anbieter verantwortlich.'

export default async function ImpressumPage() {
  const de = (await getLocale()) === 'de'
  return (
    <>
      <Sidebar />
      <Navbar />
      <div className="min-h-screen bg-[var(--bg-primary)] lg:ml-64">
        <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-7 sm:px-8 lg:px-10">
          <BackLink />
          <div className="mb-8">
            <h1 className="text-[34px] font-extrabold leading-[1.02] tracking-[-0.03em] text-[var(--text-primary)] sm:text-[46px] mb-2">Impressum</h1>
            <p className="text-[var(--text-secondary)]">{de ? 'Angaben gemäß § 5 DDG' : 'Legal notice (§ 5 DDG)'}</p>
          </div>

          <div className="prose prose-invert max-w-none space-y-6 text-[var(--text-primary)]">
            <section>
              <h2 className="text-2xl font-semibold text-[var(--text-primary)] mb-4">{de ? 'Anbieter und Verantwortlicher für den Inhalt' : 'Provider and person responsible for content'}</h2>
              <p className="text-[var(--text-secondary)] leading-relaxed">
                <strong className="text-[var(--text-primary)]">Nico Hennecke</strong>
                <br />
                {de ? 'E-Mail' : 'Email'}: <a href="mailto:nico@hennecke.email" className="text-[var(--accent-text)] hover:underline">nico@hennecke.email</a>
              </p>
              <p className="text-[var(--text-secondary)] leading-relaxed mt-3">
                {de
                  ? 'Die vollständige Postanschrift kann bei Bedarf angefragt werden. Bitte kontaktieren Sie uns unter der oben genannten E-Mail-Adresse, wenn Sie diese für rechtliche oder datenschutzrechtliche Zwecke benötigen.'
                  : 'Full postal address can be provided on request. Please contact us at the email address above if you need it for legal or data protection purposes.'}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-[var(--text-primary)] mb-4">{de ? 'Kontakt für Datenschutz' : 'Contact for data protection'}</h2>
              <p className="text-[var(--text-secondary)] leading-relaxed">
                {de ? DE_368 : 'For questions about data protection, to exercise your rights (access, rectification, erasure, etc.), or to contact our data protection contact, please use:'}{' '}
                <a href="mailto:nico@hennecke.email" className="text-[var(--accent-text)] hover:underline">nico@hennecke.email</a>.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-[var(--text-primary)] mb-4">{de ? 'Haftungsausschluss' : 'Disclaimer'}</h2>
              <p className="text-[var(--text-secondary)] leading-relaxed">
                {de ? DE_617 : 'The contents of this website were created with care. We do not guarantee that the content is complete, correct, or up to date. As a service provider we are responsible for our own content on these pages; we are not obliged to monitor transmitted or stored third-party information or to investigate circumstances that indicate illegal activity.'}
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold text-[var(--text-primary)] mb-4">Links</h2>
              <p className="text-[var(--text-secondary)] leading-relaxed">
                {de ? DE_548 : 'Our site may contain links to external websites. We have no influence over their content and do not adopt it. The respective provider is responsible for the content of linked pages.'}
              </p>
            </section>
          </div>

          <div className="mt-12 pt-8 border-t border-[var(--border-hover)]">
            <p className="text-sm text-[var(--text-secondary)]">
              <Link href="/privacy" className="text-[var(--accent-text)] hover:underline">{de ? 'Datenschutz' : 'Privacy Policy'}</Link>
              {' · '}
              <Link href="/cookies" className="text-[var(--accent-text)] hover:underline">{de ? 'Cookies' : 'Cookie Policy'}</Link>
              {' · '}
              <Link href="/terms" className="text-[var(--accent-text)] hover:underline">{de ? 'Nutzungsbedingungen' : 'Terms of Service'}</Link>
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
