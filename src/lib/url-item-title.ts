import type { UrlListItem } from '@/types/url-list'

const BASIC_ENTITIES: Record<string, string> = {
  amp: '&',
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  nbsp: ' ',
}

/** Decodes numeric (&#39; &#x27;) and the handful of everyday named entities */
export function decodeEntities(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, body: string) => {
    if (body[0] === '#') {
      const code =
        body[1].toLowerCase() === 'x' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10)
      try {
        return String.fromCodePoint(code)
      } catch {
        return match
      }
    }
    return BASIC_ENTITIES[body.toLowerCase()] ?? match
  })
}

/** "netflix.com" from a full URL; undefined if it doesn't parse */
export function linkHost(url: string | undefined): string | undefined {
  if (!url) return undefined
  try {
    return new URL(url).hostname.replace(/^(?:www|m|mobile)\./, '')
  } catch {
    return undefined
  }
}

const SEPARATORS = [' | ', ' - ', ' – ', ' — ', ' · ', ' : ']

/**
 * Trims the SEO dressing sites put in their page titles, so a card reads
 * "American Gods" rather than "American Gods (TV Series 2017–2021) ⭐ 7.6 |
 * Drama, Fantasy, Mystery". Only removes a trailing segment when it names
 * the site itself, so a hand-written title with a dash in it is left alone.
 */
function stripSiteDressing(title: string, host: string): string {
  let out = title
  const labels = host.split('.')
  const brand = labels.length >= 2 ? labels[labels.length - 2].toLowerCase() : ''

  if (brand === 'imdb') {
    out = out
      .replace(/\s*⭐.*$/, '')
      .replace(/\s*\((?:TV\s+)?(?:Mini[\s-]?)?(?:Series|Movie|Episode|Special|Short|Video)[^)]*\)\s*$/i, '')
      .replace(/\s*-\s*IMDb\s*$/i, '')
  }

  if (brand.length >= 3) {
    for (let pass = 0; pass < 2; pass++) {
      const cut = Math.max(...SEPARATORS.map((sep) => out.lastIndexOf(sep)))
      if (cut <= 0) break
      const tail = out.slice(cut).toLowerCase().replace(/[^a-z\d]/g, '')
      if (!tail.includes(brand)) break
      out = out.slice(0, cut)
    }
  }

  if (brand === 'netflix') out = out.replace(/^Watch\s+/i, '')

  out = out.trim()
  return out || title
}

/**
 * The title to show (and save) for a Shares/Local item. Collapses the
 * whitespace and newlines that unfurled og:titles carry, decodes stray HTML
 * entities, trims site-name dressing, and never returns an empty string: a
 * title that is only spaces falls back to the place name, then the link's
 * host, then "Untitled", so every card can be told apart.
 */
export function itemTitle(item: Pick<UrlListItem, 'title' | 'url' | 'place'>): string {
  const host = item.place ? undefined : linkHost(item.url)
  let title = decodeEntities(item.title ?? '').replace(/\s+/g, ' ').trim()
  if (title && host) title = stripSiteDressing(title, host)
  if (title) return title
  if (item.place?.name?.trim()) return item.place.name.trim()
  return linkHost(item.url) ?? 'Untitled'
}
