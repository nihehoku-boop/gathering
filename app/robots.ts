import { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/sitemap-base'

export default function robots(): MetadataRoute.Robots {
  const baseUrl = siteUrl()
  
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/admin/',
          '/auth/',
          '/profile/',
          '/collections/',
          '/wishlist/',
          '/statistics/',
          '/settings/',
        ],
      },
      // Allow AI crawlers (ChatGPT, Claude, etc.) to access more content
      {
        userAgent: ['GPTBot', 'ChatGPT-User', 'CCBot', 'anthropic-ai', 'Claude-Web', 'Google-Extended'],
        allow: '/',
        disallow: [
          '/api/',
          '/admin/',
          '/auth/',
          '/settings/',
        ],
      },
    ],
    sitemap: [`${baseUrl}/sitemap.xml`, `${baseUrl}/people/sitemap.xml`, `${baseUrl}/characters/sitemap.xml`, `${baseUrl}/stories/sitemap.xml`],
  }
}

