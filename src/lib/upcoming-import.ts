import { UpcomingItemForm } from '@/types/upcoming'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/**
 * Parse deep-link query params (e.g. from golf-events-map's "Add to Side by Side" button)
 * into a pre-filled UpcomingItemForm. Returns null if `addEvent=1` is absent or title is empty.
 */
export function parseUpcomingImportParams(search: string): UpcomingItemForm | null {
  const params = new URLSearchParams(search)
  if (params.get('addEvent') !== '1') return null

  const title = params.get('title')?.trim()
  if (!title) return null

  const rawStart = params.get('startDate')?.trim() ?? ''
  const rawEnd = params.get('endDate')?.trim() ?? ''
  const startDate = ISO_DATE.test(rawStart) ? rawStart : ''
  const endDate = ISO_DATE.test(rawEnd) ? rawEnd : startDate

  const rawStatus = params.get('status')
  const status: UpcomingItemForm['status'] =
    rawStatus === 'tickets' || rawStatus === 'definitely' || rawStatus === 'maybe'
      ? rawStatus
      : 'maybe'

  return {
    title,
    description: params.get('description')?.trim() || '',
    url: params.get('url')?.trim() || '',
    imageUrl: params.get('imageUrl')?.trim() || '',
    location: params.get('location')?.trim() || '',
    startDate,
    endDate,
    status,
  }
}
