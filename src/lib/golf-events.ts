import { UpcomingItem, UpcomingItemForm } from '@/types/upcoming'

export type GolfEventCategory = 'pat' | 'education' | 'section' | 'tour'

export interface RegionalGolfEvent {
  id: string
  title: string
  category: GolfEventCategory
  source: string
  section?: string
  startDate: string
  endDate: string
  venue?: string
  city: string
  state: string
  lat: number | null
  lng: number | null
  virtual?: boolean
  url: string
  registerUrl?: string
  registrationDeadline?: string
  openSpots?: number | null
  waitlistCount?: number | null
  summary?: string
}

export interface RegionalGolfEventsFeed {
  sweptAt: string
  origin: { name: string; lat: number; lng: number }
  maxSweepHours: number
  events: RegionalGolfEvent[]
}

export const GOLF_EVENTS_FEED_URL =
  process.env.NEXT_PUBLIC_GOLF_EVENTS_FEED_URL ||
  'https://golf-events-map.netlify.app/data/events.json'

export const GOLF_EVENTS_MAP_URL = 'https://golf-events-map.netlify.app'

export const NASHVILLE = { lat: 36.1627, lng: -86.7816 }

export const GOLF_EVENT_CATEGORY_LABELS: Record<GolfEventCategory, string> = {
  pat: 'PAT',
  education: 'Education',
  section: 'Section & Shows',
  tour: 'Pro Tour',
}

export function estimateDriveHours(
  origin: { lat: number; lng: number },
  target: { lat: number; lng: number }
): number {
  const R = 3958.8
  const rad = Math.PI / 180
  const dLat = (target.lat - origin.lat) * rad
  const dLng = (target.lng - origin.lng) * rad
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(origin.lat * rad) * Math.cos(target.lat * rad) * Math.sin(dLng / 2) ** 2
  const straightMiles = 2 * R * Math.asin(Math.sqrt(h))
  return straightMiles < 0.5 ? 0 : (straightMiles * 1.15) / 65 + 0.08
}

export function formatDriveLabel(hours: number): string {
  if (hours < 0.15) return 'In town'
  const mins = Math.round(hours * 60)
  if (mins < 60) return `~${mins} min`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (m < 8) return `~${h} hr`
  if (m > 52) return `~${h + 1} hr`
  return `~${h}h ${Math.round(m / 5) * 5}m`
}

export function formatEventLocation(ev: RegionalGolfEvent): string {
  if (ev.virtual) return 'Online'
  const place = ev.city && ev.state ? `${ev.city}, ${ev.state}` : ev.city || ev.state
  return ev.venue ? `${ev.venue} · ${place}` : place
}

export function formatEventDates(startDate: string, endDate: string): string {
  const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) => {
    const [y, m, d] = iso.split('-').map(Number)
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
      ...opts,
      timeZone: 'UTC',
    })
  }
  if (startDate === endDate) {
    return fmt(startDate, { month: 'short', day: 'numeric', year: 'numeric' })
  }
  if (startDate.slice(0, 7) === endDate.slice(0, 7)) {
    return `${fmt(startDate, { month: 'short', day: 'numeric' })}–${Number(endDate.slice(8, 10))}, ${startDate.slice(0, 4)}`
  }
  return `${fmt(startDate, { month: 'short', day: 'numeric' })} – ${fmt(endDate, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`
}

export function toUpcomingForm(ev: RegionalGolfEvent): UpcomingItemForm {
  const descParts = [
    ev.source,
    ev.registrationDeadline ? `Reg deadline: ${ev.registrationDeadline}` : '',
    ev.summary ?? '',
  ].filter(Boolean)

  return {
    title: ev.title,
    description: descParts.join(' · ').slice(0, 400),
    url: ev.registerUrl || ev.url,
    location: formatEventLocation(ev),
    startDate: ev.startDate,
    endDate: ev.endDate,
    status: 'maybe',
  }
}

export function isAlreadyInUpcoming(ev: RegionalGolfEvent, upcoming: UpcomingItem[]): boolean {
  const evUrls = new Set([ev.url, ev.registerUrl].filter(Boolean).map((u) => u!.toLowerCase()))
  const evKey = `${ev.title.trim().toLowerCase()}|${ev.startDate}`
  return upcoming.some((u) => {
    if (u.url && evUrls.has(u.url.toLowerCase())) return true
    return `${u.title.trim().toLowerCase()}|${u.startDate}` === evKey
  })
}
