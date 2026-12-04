// Dev-only fixtures for the Shares/Local card grid (UrlList). Loaded through
// the same boundary as real data (UrlList's loadData) when the dev toggle
// picks a mode; dynamically imported, so it never ships in a production
// bundle. Every worst-case value is something an unfurl, a Places lookup, or
// a person typing could plausibly produce. Keep this as the regression test
// for the card grid.
import type { Tag, UrlListItem } from '@/types/url-list'

export type DataMode = 'worst' | 'empty' | 'one' | 'many'
export const DATA_MODES: { key: DataMode | null; label: string }[] = [
  { key: null, label: 'Demo data' },
  { key: 'worst', label: 'Worst case' },
  { key: 'empty', label: 'Empty' },
  { key: 'one', label: 'One' },
  { key: 'many', label: '1,000 rows' },
]

type ListType = UrlListItem['listType']

// Inline images so the fixture never depends on an outside host
const svg = (w: number, h: number, a: string, b: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`
  )}`
const WIDE = svg(1600, 900, '#c96', '#634')
const TALL = svg(200, 4000, '#69c', '#235') // a phone screenshot of a menu
const PANORAMA = svg(4000, 200, '#9c6', '#352')
const BROKEN = 'https://images.example.com/og/expired-signed-url.jpg?X-Amz-Expires=3600' // 404s like an expired og:image

function tag(name: string, listType: ListType, listId: string, i: number): Tag {
  return { id: `fixture-tag-${i}`, name, listId, listType, createdAt: new Date(2026, 0, 1) }
}

function item(
  i: number,
  listType: ListType,
  listId: string,
  fields: Partial<UrlListItem> & { title: string }
): UrlListItem {
  return {
    id: `fixture-item-${i}`,
    listType,
    listId,
    archived: false,
    tags: [],
    createdAt: new Date(Date.UTC(2026, 11, 1) - i * 60_000), // newest first, stable order
    updatedAt: new Date(2026, 11, 1),
    ...fields,
  }
}

function worst(listType: ListType, listId: string) {
  const names = [
    'restaurant', 'date-night-when-the-grandparents-are-in-town', 'outdoor', 'bar',
    'live music', 'kid-friendly', 'brunch', 'Weihnachtsmarktbesuche', 'coffee',
    'patio', 'rooftop', 'reservations', 'cash-only', 'late night', 'dog friendly',
    'birthday ideas', 'movie', 'show', 'nerdery', 'shopping', 'destinations', 'Untagged ideas',
  ]
  const tags = names.map((n, i) => tag(n, listType, listId, i))
  const t = (...idx: number[]) => idx.map((i) => tags[i])

  const items: UrlListItem[] = [
    // 1. An og:title written for SEO, not for a 170px card
    item(1, listType, listId, {
      title:
        "The 47 Best Things to Do in Nashville Right Now (Updated December 2026) — Locals' Picks, Hidden Gems & Easy Day Trips | Condé Nast Traveler",
      imageUrl: WIDE,
      tags: t(2, 5, 6, 9, 13, 15),
    }),
    // 2. Unfurl failed, so the title fell back to the raw URL: no spaces to wrap at
    item(2, listType, listId, {
      title: 'https://www.example.com/watch?v=dQw4w9WgXcQ&list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf&index=7',
      url: 'https://www.example.com/watch?v=dQw4w9WgXcQ&list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf&index=7',
    }),
    // 3. The 2022 film "X": a one-character title
    item(3, listType, listId, { title: 'X', imageUrl: TALL, tags: t(16) }),
    // 4. og:image whose signed URL expired
    item(4, listType, listId, { title: 'Cotswold Way hike', imageUrl: BROKEN, tags: t(20) }),
    // 5. One tag wider than the card, plus a German compound
    item(5, listType, listId, {
      title: 'Husk',
      imageUrl: PANORAMA,
      tags: t(1, 7),
    }),
    // 6. Title saved as whitespace (nonEmptyString accepts it), no image, no tags
    item(6, listType, listId, { title: '   ' }),
    // 7. Newline inside og:title, and markup characters that must stay literal
    item(7, listType, listId, {
      title: 'Bar Ena\nWine bar & small plates — <b>now open</b> &amp; booking',
      imageUrl: WIDE,
      tags: t(3, 4),
    }),
    // 8. Google Places name in CJK + emoji, and an RTL name
    item(8, listType, listId, { title: '长虹麻辣烫 ChangHong Spicy Hot Pot 🌶️🌶️🌶️', tags: t(0) }),
    item(9, listType, listId, { title: 'مطعم الأميرة للمأكولات اللبنانية', imageUrl: WIDE, tags: t(0, 12) }),
    // 10. Diacritics stacked in a tall script
    item(10, listType, listId, { title: 'Phở Đặng Thị Ngọc Hân — Bếp Việt', imageUrl: WIDE, tags: t(0, 21) }),
  ]
  return { items, tags }
}

function demoLike(i: number, listType: ListType, listId: string): UrlListItem {
  const titles = ['Char Restaurant', 'Noko Yaki', 'The Adventure Park at Nashville', 'Bar Ena', "Jack's Deli"]
  return item(i, listType, listId, { title: `${titles[i % titles.length]} ${i + 1}`, imageUrl: i % 3 ? WIDE : undefined })
}

export function urlListFixture(mode: DataMode, listType: ListType, listId: string) {
  switch (mode) {
    case 'worst':
      return worst(listType, listId)
    case 'empty':
      return { items: [], tags: [] }
    case 'one': {
      const only = tag('restaurant', listType, listId, 0)
      return { items: [item(0, listType, listId, { title: 'Char Restaurant', imageUrl: WIDE, tags: [only] })], tags: [only] }
    }
    case 'many':
      return { items: Array.from({ length: 1000 }, (_, i) => demoLike(i, listType, listId)), tags: [] }
  }
}
