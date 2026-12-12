import {
  estimateDriveHours,
  formatDriveLabel,
  formatEventDates,
  isAlreadyInUpcoming,
  NASHVILLE,
  RegionalGolfEvent,
  toUpcomingForm,
} from '@/lib/golf-events'
import { parseUpcomingImportParams } from '@/lib/upcoming-import'
import { UpcomingItem } from '@/types/upcoming'

describe('parseUpcomingImportParams', () => {
  it('returns null when addEvent flag is missing', () => {
    expect(parseUpcomingImportParams('?title=Test')).toBeNull()
  })

  it('parses deep-link query params into a maybe UpcomingItemForm', () => {
    const form = parseUpcomingImportParams(
      '?addEvent=1&title=TN+PGA+Show&startDate=2027-02-22&endDate=2027-02-23&location=Franklin%2C+TN&url=https%3A%2F%2Ftennpga.com%2Ftn-pga-show%2F&description=Annual+show'
    )
    expect(form).toEqual({
      title: 'TN PGA Show',
      startDate: '2027-02-22',
      endDate: '2027-02-23',
      location: 'Franklin, TN',
      url: 'https://tennpga.com/tn-pga-show/',
      imageUrl: '',
      description: 'Annual show',
      status: 'maybe',
    })
  })
})

describe('golf-events helpers', () => {
  const sample: RegionalGolfEvent = {
    id: 'tennpga-show-2027',
    title: '2027 Tennessee PGA Merchandise Show',
    category: 'section',
    source: 'Tennessee PGA',
    startDate: '2027-02-22',
    endDate: '2027-02-23',
    venue: 'The Factory at Franklin',
    city: 'Franklin',
    state: 'TN',
    lat: 35.9296,
    lng: -86.8576,
    url: 'https://tennpga.com/tn-pga-show/',
    summary: 'Annual section show.',
  }

  it('estimates realistic drive times from Nashville', () => {
    const hrs = estimateDriveHours(NASHVILLE, { lat: 35.9296, lng: -86.8576 })
    expect(hrs).toBeLessThan(0.5)
    expect(formatDriveLabel(hrs)).toMatch(/^~\d+ min$/)
  })

  it('formats date ranges and converts to UpcomingItemForm', () => {
    expect(formatEventDates('2027-02-22', '2027-02-23')).toBe('Feb 22–23, 2027')
    const form = toUpcomingForm(sample)
    expect(form.status).toBe('maybe')
    expect(form.location).toBe('The Factory at Franklin · Franklin, TN')
  })

  it('detects events already saved in Upcoming by URL or title+date', () => {
    const existing: UpcomingItem[] = [
      {
        id: 'u1',
        title: '2027 Tennessee PGA Merchandise Show',
        url: 'https://tennpga.com/tn-pga-show/',
        startDate: '2027-02-22',
        endDate: '2027-02-23',
        status: 'maybe',
        listId: '0',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]
    expect(isAlreadyInUpcoming(sample, existing)).toBe(true)
    expect(isAlreadyInUpcoming({ ...sample, id: 'other', title: 'Other', url: 'https://example.com' }, existing)).toBe(false)
  })
})
