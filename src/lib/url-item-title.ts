import type { UrlListItem } from '@/types/url-list'

/**
 * The title to show (and save) for a Shares/Local item. Collapses the
 * whitespace and newlines that unfurled og:titles carry, and never returns
 * an empty string: a title that is only spaces falls back to the place name,
 * then the link's host, then "Untitled", so every card can be told apart.
 */
export function itemTitle(item: Pick<UrlListItem, 'title' | 'url' | 'place'>): string {
  const title = item.title?.replace(/\s+/g, ' ').trim()
  if (title) return title
  if (item.place?.name?.trim()) return item.place.name.trim()
  if (item.url) {
    try {
      return new URL(item.url).hostname.replace(/^www\./, '')
    } catch {
      // not a parseable URL: fall through
    }
  }
  return 'Untitled'
}
