/**
 * Reads the issue lists of the Lustiges Taschenbuch series from the
 * publisher's site (lustiges-taschenbuch.de). Used by the import script and
 * by the cron job that looks for new volumes.
 */

export const LTB_ORIGIN = 'https://lustiges-taschenbuch.de'
const USER_AGENT = 'ColletroBot/1.0 (+https://www.colletro.com)'

export interface LtbSeries {
  /** Display name, e.g. "LTB Spezial" */
  name: string
  /** Path of the listing page, e.g. "/ausgaben/nebenreihen/spezial" */
  path: string
  /** Absolute URL of the series teaser image, if any */
  image: string | null
}

export interface LtbIssue {
  number: number | null
  /** Raw issue slug from the URL, e.g. "band-12" or "ltb-619" */
  slug: string
  name: string
  /** Absolute cover URL on the publisher's site */
  cover: string | null
  /** Absolute URL of the issue page */
  url: string
}

/** The main numbered series lives outside the Nebenreihen section. */
export const MAIN_SERIES: LtbSeries = {
  name: 'Lustiges Taschenbuch',
  path: '/ausgaben/alle-ausgaben',
  image: null,
}

const ENTITIES: Record<string, string> = {
  amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ',
  auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß',
  hellip: '…', ndash: '–', mdash: '—',
}

export function decodeHtml(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name] ?? m)
    .replace(/\u00ad/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function absolute(src: string | undefined | null): string | null {
  if (!src) return null
  if (src.startsWith('http')) return src
  return LTB_ORIGIN + (src.startsWith('/') ? src : `/${src}`)
}

async function fetchPage(url: string, attempt = 0): Promise<{ html: string; url: string }> {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
    redirect: 'follow',
    cache: 'no-store',
  })
  if (res.status >= 500 && attempt < 2) {
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)))
    return fetchPage(url, attempt + 1)
  }
  if (!res.ok) throw new Error(`${url} answered ${res.status}`)
  return { html: await res.text(), url: res.url || url }
}

async function fetchHtml(url: string) {
  return (await fetchPage(url)).html
}

/** Every Nebenreihe listed on /ausgaben/nebenreihen. */
export async function fetchLtbSeries(): Promise<LtbSeries[]> {
  const html = await fetchHtml(`${LTB_ORIGIN}/ausgaben/nebenreihen`)
  const series: LtbSeries[] = []
  const seen = new Set<string>()
  const block = /<h2[^>]*class="block-title"[^>]*>([\s\S]*?)<\/h2>[\s\S]*?<a href="(\/ausgaben\/nebenreihen\/[^"/?#]+)"[\s\S]*?<img[^>]*src="([^"]*)"/g
  for (const m of html.matchAll(block)) {
    const path = m[2]
    if (seen.has(path.toLowerCase())) continue
    seen.add(path.toLowerCase())
    series.push({ name: decodeHtml(m[1].replace(/<[^>]+>/g, '')), path, image: absolute(m[3]) })
  }
  return series
}

/** Parses one listing page into issues. */
export function parseIssueListing(html: string, seriesPath: string): LtbIssue[] {
  const issues: LtbIssue[] = []
  const siblings: LtbIssue[] = []
  const entry = /<a href="([^"]+)" class="cemetery-tombstone[^"]*">([\s\S]*?)<\/a>/g
  for (const m of html.matchAll(entry)) {
    const href = m[1]
    // Only direct children of the series page; reprints live one level deeper ("…/ltb-240/auflage-2")
    const parent = href.slice(0, href.lastIndexOf('/')).toLowerCase()
    const own = parent === seriesPath.toLowerCase()
    // A few series pages list volumes stored under another slug ("sonderband" shows "ltb-sonderband/…")
    const sibling = seriesPath.startsWith('/ausgaben/nebenreihen/') && /^\/ausgaben\/nebenreihen\/[^/]+$/.test(parent)
    if (!own && !sibling) continue
    const target = own ? issues : siblings
    const rest = href.slice(href.lastIndexOf('/') + 1)
    const body = m[2]
    const slug = rest
    const img = body.match(/<img[^>]*src="([^"]*)"[^>]*alt="([^"]*)"/)
    const title = body.match(/field--name-title[^>]*>([\s\S]*?)<\/span>/)
    const alt = img ? decodeHtml(img[2]) : ''
    // The slug carries the volume number ("band-12", "ltb-537-313-neue-nachrichten").
    // Year editions ("2024-3") have no running number; callers number those themselves.
    const yearEdition = /^\d{4}-\d+$/.test(slug)
    const slugNumber = slug.match(/\d+/)
    const number = !yearEdition && slugNumber ? Number(slugNumber[0]) : null
    const name = title ? decodeHtml(title[1].replace(/<[^>]+>/g, '')) : alt.replace(/^.*?\d+\s*[-–]\s*/, '')
    target.push({ number, slug, name: name || alt || slug, cover: absolute(img?.[1]), url: LTB_ORIGIN + href })
  }
  // Volumes of other series show up as teasers on some pages; only fall back
  // to them when the page has no volumes under its own slug
  if (issues.length) return issues
  const parents = new Set(siblings.map((i) => i.url.slice(0, i.url.lastIndexOf('/'))))
  return parents.size === 1 ? siblings : []
}

/**
 * All issues of a series, newest first, following the "?page=N" pager.
 * Stops at `maxPages` or when a page brings nothing new.
 */
export async function fetchLtbIssues(series: Pick<LtbSeries, 'path'>, maxPages = 60): Promise<LtbIssue[]> {
  const all: LtbIssue[] = []
  const seen = new Set<string>()
  // Some series pages redirect ("sonderband" to "ltb-sonderband"); follow where they land
  let path = series.path
  for (let page = 0; page < maxPages; page++) {
    const { html, url: finalUrl } = await fetchPage(`${LTB_ORIGIN}${path}${page ? `?page=${page}` : ''}`)
    if (page === 0) path = new URL(finalUrl).pathname.replace(/\/$/, '') || path
    const issues = parseIssueListing(html, path)
    const fresh = issues.filter((i) => !seen.has(i.slug))
    if (fresh.length === 0) break
    for (const i of fresh) {
      seen.add(i.slug)
      all.push(i)
    }
    if (!html.includes(`?page=${page + 1}"`)) break
    await new Promise((r) => setTimeout(r, 250))
  }
  return all
}

/** Release date ("DD.MM.YYYY") from an issue page, if the page shows one. */
export async function fetchLtbReleaseDate(issueUrl: string): Promise<string | null> {
  try {
    const html = await fetchHtml(issueUrl)
    const text = decodeHtml(html.replace(/<[^>]+>/g, ' '))
    const m = text.match(/Erscheinungsdatum:?\s*(\d{2}\.\d{2}\.\d{4})/)
    return m ? m[1] : null
  } catch {
    return null
  }
}

/** The series logo shown on its listing page ("Logo des LTB Spezial"), if any */
export async function fetchLtbSeriesLogo(seriesPath: string): Promise<string | null> {
  try {
    const html = await fetchHtml(`${LTB_ORIGIN}${seriesPath}`)
    for (const m of html.matchAll(/<img[^>]*src="([^"]+)"[^>]*alt="([^"]*)"/g)) {
      if (/\blogo\b/i.test(m[2]) && !/newsletter|NL_/i.test(m[1])) return absolute(m[1])
    }
    return null
  } catch {
    return null
  }
}
