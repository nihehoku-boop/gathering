import { prisma } from '@/lib/prisma'
import type { Locale } from '@/lib/i18n/config'

/**
 * Descriptions of the ready-made series, in both languages. A collection
 * added from a series shows the current text in the reader's language,
 * as long as its owner has not written their own.
 */
const TEXTS: Record<string, [de: string, en: string]> = {
  'de/LTB': ['Die Hauptreihe seit 1967: jeden Monat ein neuer Band mit rund 250 Seiten Entenhausen.', 'The main series since 1967: a new volume of about 250 pages every month.'],
  'de/LTBAT': ['Abenteuerbände, seit 2023.', 'Adventure volumes, since 2023.'],
  'de/LTBAV': ['Bände für die Adventszeit.', 'Volumes for the Advent season.'],
  'de/LTBCE': ['Klassische Geschichten im Originallook, 2019 bis 2022.', 'Classic stories in their original look, 2019 to 2022.'],
  'de/LTBCO': ['Gesammelte Geschichtenzyklen.', 'Collected story cycles.'],
  'de/LTBCR': ['Kriminalgeschichten aus Entenhausen.', 'Detective stories from Duckburg.'],
  'de/LTBDT': ['Geschichten zur Serie DuckTales.', 'Stories from the DuckTales series.'],
  'de/LTBENG': ['Das Lustige Taschenbuch auf Englisch.', 'Lustiges Taschenbuch in English.'],
  'de/LTBE': ['Bände rund um Donald, Dagobert und die Ducks.', 'Volumes around Donald, Scrooge and the ducks.'],
  'de/LTBEHS': ['Pro Band eine Figur aus Entenhausen im Mittelpunkt, 2023 bis 2026.', 'One Duckburg character per volume, 2023 to 2026.'],
  'de/LTBER': ['Eine Reise quer durch Europa, 2026.', 'A trip through Europe, 2026.'],
  'de/LTBEX': ['Exklusive Bände.', 'Exclusive volumes.'],
  'de/LTBX': ['Fußballbände zu den großen Turnieren.', 'Football volumes for the big tournaments.'],
  'de/LTBFY': ['Das Fantasy-Jahr 2013.', 'The fantasy year 2013.'],
  'de/LTBFYE': ['Fantasy-Bände ab 2022.', 'Fantasy volumes from 2022.'],
  'de/LTBBA': ['Urlaubs- und Hobbybände, von Balkonien bis Schwimmen.', 'Holiday and hobby volumes, from staycations to swimming.'],
  'de/LTBGA': ['Weltraumbände ab 2018.', 'Space volumes from 2018.'],
  'de/LTBG': ['Geschenkbände.', 'Gift volumes.'],
  'de/LTBHA': ['Der jährliche Halloween-Band.', 'The yearly Halloween volume.'],
  'de/LTBHM': ['Heavy-Metal-Bände, seit 2025.', 'Heavy metal volumes, since 2025.'],
  'de/LTBHI': ['Das Geschichtsjahr 2014.', 'The history year 2014.'],
  'de/LTBKH': ['Geschichten über die kleinen Helden Entenhausens, seit 2026.', 'Stories about the small heroes of Duckburg, since 2026.'],
  'de/LTBM': ['Bände rund um Micky, Minnie, Goofy und ihre Freunde.', 'Volumes around Mickey, Minnie, Goofy and friends.'],
  'de/LTBMP': ['Das kleine Format, 2004 bis 2010.', 'The small format, 2004 to 2010.'],
  'de/LTBMU': ['Geschichten in deutschen Mundarten.', 'Stories in German dialects.'],
  'de/LTBMUS': ['Musical-Bände, seit 2026.', 'Musical volumes, since 2026.'],
  'de/LTBMY': ['Mystery-Bände, 2026.', 'Mystery volumes, 2026.'],
  'de/LTBNL': ['Kleine Bände zum Nikolaustag.', 'Small volumes for Saint Nicholas Day.'],
  'de/LTBOS': ['Der jährliche Osterband.', 'The yearly Easter volume.'],
  'de/LTBPC': ['Phantomias-Geschichten gesammelt, ab 2025.', 'Phantomias stories collected, from 2025 on.'],
  'de/LTBPR': ['Hardcover-Bände mit langen Geschichten und Bonusmaterial.', 'Hardcover volumes with long stories and bonus material.'],
  'de/LTBPRP': ['Die extradicken Premium-Bände, 2019 bis 2022.', 'The extra-thick Premium volumes, 2019 to 2022.'],
  'de/LTBRO': ['Geschichten von Königen, Königinnen und Schlössern.', 'Stories of kings, queens and castles.'],
  'de/LTBSO': ['Der jährliche Sommerband.', 'The yearly summer volume.'],
  'de/LTBSS': ['Bände zu den Sommerspielen 2016.', 'Volumes for the 2016 summer games.'],
  'de/LTBSBM': ['Jubiläumsbände für Donald und Micky.', 'Anniversary volumes for Donald and Mickey.'],
  'de/LTBSE': ['Jubiläums- und Sonderausgaben, meist vier Bände im Jahr.', 'Anniversary and special editions, usually four volumes a year.'],
  'de/LTBSC': ['Weltraumbände ab 2025.', 'Space volumes from 2025.'],
  'de/LTBSP': ['Themenbände mit 512 Seiten, seit 1997 alle zwei Monate.', 'Themed 512-page volumes, every two months since 1997.'],
  'de/LTBUP': ['Die komplette Phantomias-Saga, 2015 bis 2022.', 'The complete Phantomias saga, 2015 to 2022.'],
  'de/LTBSB': ['Der jährliche Weihnachtsband.', 'The yearly Christmas volume.'],
  'de/LTBWR': ['Eine Reise um die Welt, 2021.', 'A trip around the world, 2021.'],
  'de/LTBW': ['Winterbände.', 'Winter volumes.'],
  'de/LTBYC': ['Geschichten für jüngere Leser, seit 2022.', 'Stories for younger readers, since 2022.'],
  'de/LTBPS': ['Bände, die jeweils einem Zeichner gewidmet sind.', 'Volumes dedicated to one artist.'],
  'LTB Lesespaß': ['Bände für Leseanfänger.', 'Volumes for first-time readers.'],
  'LTB Themenbände': ['Einzelne Themenbände, vom Kochbuch bis zum Rätselbuch.', 'One-off themed volumes, from the cookbook to the puzzle book.'],
}

export function seriesDescription(key: { inducksCode?: string | null; name?: string | null }, locale: Locale): string | null {
  const text = (key.inducksCode && TEXTS[key.inducksCode]) || (key.name && TEXTS[key.name]) || null
  return text ? text[locale === 'de' ? 0 : 1] : null
}

type WithDescription = { recommendedCollectionId?: string | null; description?: string | null }

/**
 * Swaps the description of collections added from a series for the current
 * text, unless the owner changed it. Unchanged means: empty, the series'
 * stored text, or one of our own texts in either language.
 */
export async function withSeriesDescriptions<T extends WithDescription>(collections: T[], locale: Locale): Promise<T[]> {
  const ids = [...new Set(collections.map((c) => c.recommendedCollectionId).filter(Boolean))] as string[]
  if (!ids.length) return collections
  const series = (await prisma.recommendedCollection.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true, description: true, inducksCode: true },
  })) as { id: string; name: string; description: string | null; inducksCode: string | null }[]
  const byId = new Map(series.map((s) => [s.id, s]))
  const ours = new Set(Object.values(TEXTS).flat())
  return collections.map((c) => {
    const s = c.recommendedCollectionId ? byId.get(c.recommendedCollectionId) : undefined
    if (!s) return c
    const current = (c.description ?? '').trim()
    const untouched = !current || current === (s.description ?? '').trim() || ours.has(current)
    const text = seriesDescription(s, locale)
    return untouched && text ? { ...c, description: text } : c
  })
}
