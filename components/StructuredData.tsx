import { siteUrl } from '@/lib/sitemap-base'
import JsonLd from './JsonLd'

/**
 * Site-wide structured data (JSON-LD): the site with its series search, the
 * project behind it and the free web app. Pages add their own on top (JsonLd).
 */
export default function StructuredData() {
  const baseUrl = siteUrl()

  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Colletro',
    url: baseUrl,
    inLanguage: 'de-DE',
    description: 'Lustiges Taschenbuch und alle anderen Disney-Comics sammeln: jede Reihe mit Covern, Fortschritt, Wunschliste und Benachrichtigung bei neuen Bänden.',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${baseUrl}/series?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  }

  const organizationSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Colletro',
    url: baseUrl,
    logo: `${baseUrl}/android-chrome-512x512.png`,
    description: 'Ein kostenloses Fanprojekt für Sammler deutscher Disney-Comics',
  }

  const appSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Colletro',
    url: baseUrl,
    applicationCategory: 'LifestyleApplication',
    operatingSystem: 'Web',
    inLanguage: 'de-DE',
    description: 'Sammlungs-Tracker für Disney-Comics wie das Lustige Taschenbuch',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
  }

  return <JsonLd data={[websiteSchema, organizationSchema, appSchema]} />
}
