import crypto from 'crypto'

export const UPCOMING_FEED_STATUSES = ['tickets', 'definitely', 'maybe'] as const

export type UpcomingFeedStatus = (typeof UPCOMING_FEED_STATUSES)[number]

export interface UpcomingFeedEvent {
  id: string
  title: string
  startDate: string
  endDate: string
  status: UpcomingFeedStatus
  url: string | null
}

export interface UpcomingEventDbRow {
  id: string
  title: string
  start_date: string
  end_date: string
  status: UpcomingFeedStatus
  url: string | null
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

export function isValidDateString(value: string): boolean {
  const match = DATE_PATTERN.exec(value)
  if (!match) return false

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

export function extractBearerToken(authorizationHeader: string | null): string | null {
  if (!authorizationHeader) return null
  const match = /^Bearer\s+(\S+)$/i.exec(authorizationHeader.trim())
  return match ? match[1] : null
}

export function verifyBearerToken(providedToken: string | null, expectedToken: string): boolean {
  if (!providedToken || !expectedToken) return false

  const providedHash = crypto.createHash('sha256').update(providedToken).digest()
  const expectedHash = crypto.createHash('sha256').update(expectedToken).digest()
  return crypto.timingSafeEqual(providedHash, expectedHash)
}

export function isPrivilegedSupabaseKey(key: string): boolean {
  if (!key || key.startsWith('sb_publishable_')) {
    return false
  }

  const parts = key.split('.')
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
      if (payload?.role === 'anon') {
        return false
      }
    } catch {
      // Non-JWT secret keys (e.g. sb_secret_...) are valid
    }
  }

  return true
}

function normalizeDate(value: string): string {
  return value.slice(0, 10)
}

export function mapRowToFeedEvent(row: UpcomingEventDbRow): UpcomingFeedEvent {
  const trimmedUrl = typeof row.url === 'string' ? row.url.trim() : ''

  return {
    id: String(row.id),
    title: row.title,
    startDate: normalizeDate(row.start_date),
    endDate: normalizeDate(row.end_date),
    status: row.status,
    url: trimmedUrl.length > 0 ? trimmedUrl : null,
  }
}
