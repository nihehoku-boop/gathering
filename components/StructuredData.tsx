/**
 * Structured Data (JSON-LD) for SEO
 * Provides schema.org markup for better search engine understanding
 */

export default function StructuredData() {
  const baseUrl = process.env.NEXTAUTH_URL || 'https://colletro.com'
  
  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Colletro',
    url: baseUrl,
    description: 'Collect Lustiges Taschenbuch and other Disney comics: every series with covers, progress, a wishlist and alerts for new volumes.',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${baseUrl}/community?search={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  }

  const organizationSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Colletro',
    url: baseUrl,
    logo: `${baseUrl}/favicon.svg`,
    description: 'A home for collectors of Disney comics',
    sameAs: [], // Add social media links here when available
  }

  const softwareApplicationSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Colletro',
    url: baseUrl,
    applicationCategory: 'UtilityApplication',
    operatingSystem: 'Web',
    description: 'Collection tracker for Disney comics such as Lustiges Taschenbuch',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareApplicationSchema) }}
      />
    </>
  )
}

