import { getLocale } from '@/lib/i18n/server'
import { getMessages } from '@/lib/i18n/messages'

/**
 * FAQPage structured data for the landing page FAQ section, in the
 * visitor's language, built from the same answers the page shows.
 */
export default async function LandingFAQSchema() {
  const { faq } = getMessages(await getLocale()).landing
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
}
