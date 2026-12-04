import { decodeEntities, itemTitle } from '@/lib/url-item-title'

const share = (title: string, url: string) => itemTitle({ title, url })

describe('itemTitle', () => {
  it('decodes numeric and basic named entities', () => {
    expect(decodeEntities('Anthropic&#x27;s CEO &amp; co &#39;quoted&#39;')).toBe(
      "Anthropic's CEO & co 'quoted'"
    )
    expect(decodeEntities('AT&T; &bogus; &#xZZ;')).toBe('AT&T; &bogus; &#xZZ;')
  })

  it('trims IMDb dressing', () => {
    expect(
      share(
        'American Gods (TV Series 2017–2021) ⭐ 7.6 | Drama, Fantasy, Mystery',
        'https://www.imdb.com/title/tt1898069/'
      )
    ).toBe('American Gods')
    expect(share('Heat (1995) - IMDb', 'https://www.imdb.com/title/tt0113277/')).toBe('Heat (1995)')
  })

  it('trims a trailing segment that names the site', () => {
    expect(
      share('Watch The Plastic Detox | Netflix Official Site', 'https://www.netflix.com/title/1')
    ).toBe('The Plastic Detox')
    expect(share('Great tent - REI Co-op', 'https://www.rei.com/product/1')).toBe('Great tent')
  })

  it('leaves titles alone when the tail is not the site name', () => {
    expect(share('Paris - a weekend guide', 'https://example.com/paris')).toBe(
      'Paris - a weekend guide'
    )
    expect(share('YouTube', 'https://www.youtube.com/watch?v=1')).toBe('YouTube')
  })

  it('does not touch place names', () => {
    expect(
      itemTitle({
        title: 'Five Daughters Bakery | L&L Market',
        url: 'https://www.google.com/maps/place/?q=place_id:abc',
        place: { placeId: 'abc', name: 'x', address: '', lat: 0, lng: 0, types: [] },
      })
    ).toBe('Five Daughters Bakery | L&L Market')
  })

  it('falls back to place name, host, then Untitled', () => {
    expect(itemTitle({ title: '  ', url: 'https://www.example.com/a' })).toBe('example.com')
    expect(itemTitle({ title: '' })).toBe('Untitled')
  })
})
