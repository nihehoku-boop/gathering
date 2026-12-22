/**
 * Reads a collection written down by hand ("LTB 1-250, 300", "Spezial 12 bis 40",
 * "Micky Maus 1985/1-52") or pasted from a spreadsheet, and finds the series and
 * issue numbers in it. Pure functions, so the same code runs on the server and
 * in tests.
 */

export type SeriesAlias = {
  code: string
  /** Names the series goes by, as written: "LTB Spezial", "Lustiges Taschenbuch Spezial", "LTBSP" */
  aliases: string[]
  /** Issues are numbered by year, like Micky Maus "1985-12" */
  yearStyle: boolean
}

export type ParsedSeries = {
  code: string
  /** Issue keys as our lists store them: "12", or "1985-07" for yearly series */
  keys: Set<string>
  /** Whole years asked for ("Micky Maus 1985"), for yearly series */
  years: Set<string>
}

export type ParseResult = {
  series: ParsedSeries[]
  /** Lines with content where no series or number was found */
  unread: string[]
}

/** Lower case, umlauts spelled out, anything else but letters and digits turned into single spaces */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/&/g, ' und ')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** A pattern for a normalized alias that accepts the original spelling: umlauts, hyphens, "&" */
function aliasPattern(norm: string): RegExp {
  const words = norm.split(' ').map((w) =>
    escape(w)
      .replace(/ae/g, '(?:ae|ä)')
      .replace(/oe/g, '(?:oe|ö)')
      .replace(/ue/g, '(?:ue|ü)')
      .replace(/ss/g, '(?:ss|ß)')
  )
  const body = words.map((w) => (w === 'und' ? '(?:und|&)' : w)).join('[^\\p{L}\\d]*')
  return new RegExp(`(?<![\\p{L}\\d])${body}(?![\\p{L}])`, 'iu')
}

type Matcher = { code: string; norm: string; re: RegExp; yearStyle: boolean }

export function buildMatchers(series: SeriesAlias[]): Matcher[] {
  const seen = new Set<string>()
  const out: Matcher[] = []
  for (const s of series) {
    for (const a of s.aliases) {
      const norm = normalize(a)
      if (norm.length < 2 || seen.has(norm)) continue
      seen.add(norm)
      out.push({ code: s.code, norm, re: aliasPattern(norm), yearStyle: s.yearStyle })
    }
  }
  return out
}

/** The series named first in a line; at the same spot the longest name wins ("LTB Spezial" over "LTB") */
function findSeries(line: string, normLine: string, matchers: Matcher[]) {
  let best: { m: Matcher; start: number; end: number } | null = null
  const padded = ` ${normLine} `
  for (const m of matchers) {
    // Cheap check first; digits may follow straight away ("LTB598")
    if (!padded.includes(` ${m.norm}`)) continue
    const hit = m.re.exec(line)
    if (!hit) continue
    const start = hit.index
    const end = start + hit[0].length
    if (!best || start < best.start || (start === best.start && end - start > best.end - best.start)) best = { m, start, end }
  }
  return best
}

const MAX_RANGE = 5000
const pad2 = (n: string) => n.padStart(2, '0')

/** Words around numbers that carry no meaning: "Nr. 12", "Band 3 und 4" */
const FILLER = /^(?:[\s,;:+&#/|()[\]]+|(?:und|sowie|nr|nummer|nummern|no|band|baende|bände|bd|heft|hefte|ausgabe|ausgaben|vol|volume)\b\.?)/iu
const DASH = '(?:-|–|—|bis)'

/**
 * Reads issue numbers from the start of a text and stops at the first word
 * that is not one, so a spreadsheet row's title column is left alone.
 */
export function readNumbers(text: string, yearStyle: boolean, out: ParsedSeries): number {
  let rest = text
  let found = 0
  const add = (key: string) => {
    out.keys.add(key)
    found++
  }
  for (let guard = 0; guard < 2000 && rest.length; guard++) {
    const filler = FILLER.exec(rest)
    if (filler && filler[0].length) {
      rest = rest.slice(filler[0].length)
      continue
    }
    if (yearStyle) {
      // 1985-12, 1985/12, 1985/1-52, 1985 Nr. 3
      let m = new RegExp(`^(\\d{4})\\s*(?:[-/.]|nr\\.?)\\s*(\\d{1,3})(?:\\s*${DASH}\\s*(\\d{1,3}))?(?!\\d)`, 'iu').exec(rest)
      if (m) {
        const [from, to] = [Number(m[2]), Number(m[3] ?? m[2])]
        for (let n = Math.min(from, to); n <= Math.max(from, to); n++) add(`${m[1]}-${pad2(String(n))}`)
        rest = rest.slice(m[0].length)
        continue
      }
      // 12/1985
      m = /^(\d{1,2})\s*\/\s*(\d{4})(?!\d)/u.exec(rest)
      if (m) {
        add(`${m[2]}-${pad2(m[1])}`)
        rest = rest.slice(m[0].length)
        continue
      }
      // a whole year, or a run of years: 1985, 1985-1987
      m = new RegExp(`^(\\d{4})(?:\\s*${DASH}\\s*(\\d{4}))?(?!\\d)`, 'iu').exec(rest)
      if (m) {
        const [from, to] = [Number(m[1]), Number(m[2] ?? m[1])]
        for (let y = Math.min(from, to); y <= Math.max(from, to) && y - from < 100; y++) out.years.add(String(y))
        found++
        rest = rest.slice(m[0].length)
        continue
      }
      break
    }
    // 12, 12a, 1-250, 1 bis 250
    const m = new RegExp(`^(\\d{1,4})[a-z]?(?:\\s*${DASH}\\s*(\\d{1,4})[a-z]?)?(?![\\d\\p{L}])`, 'iu').exec(rest)
    if (!m) break
    const from = Number(m[1])
    const to = Number(m[2] ?? m[1])
    const [lo, hi] = [Math.min(from, to), Math.max(from, to)]
    if (hi - lo <= MAX_RANGE) for (let n = lo; n <= hi; n++) add(String(n))
    rest = rest.slice(m[0].length)
  }
  return found
}

/** A spreadsheet cell that says the issue is not owned */
const NOT_OWNED = /^(?:nein|no|false|fehlt|nicht vorhanden|0|-|–)$/i

export function parseSeriesText(text: string, matchers: Matcher[]): ParseResult {
  const byCode = new Map<string, ParsedSeries>()
  const unread: string[] = []
  let current: Matcher | null = null

  const target = (m: Matcher) => {
    let s = byCode.get(m.code)
    if (!s) byCode.set(m.code, (s = { code: m.code, keys: new Set(), years: new Set() }))
    return s
  }

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#') || line.startsWith('//')) continue
    // Rows a spreadsheet marks as missing
    const cells = line.split(/[;\t]/).map((c) => c.trim())
    if (cells.length > 1 && cells.some((c) => NOT_OWNED.test(c))) continue

    const hit = findSeries(line, normalize(line), matchers)
    if (hit) {
      current = hit.m
      const out = target(hit.m)
      // "LTB 12", or a row that puts the number first: "12;LTB"
      if (!readNumbers(line.slice(hit.end), hit.m.yearStyle, out) && hit.start > 0) {
        readNumbers(line.slice(0, hit.start), hit.m.yearStyle, out)
      }
      continue
    }
    // Lines under a heading such as "LTB:" belong to that series
    if (current && readNumbers(line, current.yearStyle, target(current))) continue
    if (unread.length < 20) unread.push(line.length > 80 ? `${line.slice(0, 80)}…` : line)
  }

  return { series: [...byCode.values()].filter((s) => s.keys.size || s.years.size), unread }
}

/** Issue numbers as short runs for a text list: [1,2,3,5] → "1–3, 5"; yearly keys stay as written */
export function compactKeys(keys: string[]): string {
  const plain = keys.filter((k) => /^\d+$/.test(k)).map(Number).sort((a, b) => a - b)
  const other = keys.filter((k) => !/^\d+$/.test(k)).sort()
  const runs: string[] = []
  for (let i = 0; i < plain.length; ) {
    let j = i
    while (j + 1 < plain.length && plain[j + 1] === plain[j] + 1) j++
    runs.push(j > i ? `${plain[i]}–${plain[j]}` : String(plain[i]))
    i = j + 1
  }
  // Yearly series: one run per year, "1985/1–12"
  const byYear = new Map<string, number[]>()
  const loose: string[] = []
  for (const k of other) {
    const m = /^(\d{4})-(\d{1,2})$/.exec(k)
    if (m) byYear.set(m[1], [...(byYear.get(m[1]) ?? []), Number(m[2])])
    else loose.push(k)
  }
  for (const [year, nums] of byYear) {
    nums.sort((a, b) => a - b)
    for (let i = 0; i < nums.length; ) {
      let j = i
      while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++
      runs.push(j > i ? `${year}/${nums[i]}–${nums[j]}` : `${year}/${nums[i]}`)
      i = j + 1
    }
  }
  return [...runs, ...loose].join(', ')
}
