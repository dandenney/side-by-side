/**
 * @jest-environment node
 */

import { GET } from '@/app/api/upcoming/route'
import { createClient } from '@supabase/supabase-js'
import { UpcomingEventDbRow } from '@/lib/upcoming-feed'

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(),
}))

const mockCreateClient = createClient as jest.MockedFunction<typeof createClient>

interface MockQueryState {
  table: string
  selectedColumns: string | null
  gteFilter: [string, string] | null
  inFilter: [string, string[]] | null
  orders: Array<{ column: string; ascending: boolean }>
}

function createInMemorySupabaseMock(
  rows: UpcomingEventDbRow[],
  options: { error?: Error | null } = {}
) {
  const state: MockQueryState = {
    table: '',
    selectedColumns: null,
    gteFilter: null,
    inFilter: null,
    orders: [],
  }

  interface MockBuilder {
    select: jest.Mock<MockBuilder, [string]>
    gte: jest.Mock<MockBuilder, [string, string]>
    in: jest.Mock<MockBuilder, [string, string[]]>
    order: jest.Mock<MockBuilder, [string, { ascending: boolean }]>
    then: (
      resolve: (value: { data: UpcomingEventDbRow[] | null; error: Error | null }) => void
    ) => void
  }

  const builder: MockBuilder = {
    select: jest.fn((columns: string): MockBuilder => {
      state.selectedColumns = columns
      return builder
    }),
    gte: jest.fn((column: string, value: string): MockBuilder => {
      state.gteFilter = [column, value]
      return builder
    }),
    in: jest.fn((column: string, values: string[]): MockBuilder => {
      state.inFilter = [column, values]
      return builder
    }),
    order: jest.fn((column: string, { ascending }: { ascending: boolean }): MockBuilder => {
      state.orders.push({ column, ascending })
      return builder
    }),
    then: (
      resolve: (value: { data: UpcomingEventDbRow[] | null; error: Error | null }) => void
    ) => {
      if (options.error) {
        resolve({ data: null, error: options.error })
        return
      }

      let filtered = [...rows]
      if (state.gteFilter) {
        const [col, minVal] = state.gteFilter
        filtered = filtered.filter((row) => String(row[col as keyof UpcomingEventDbRow]) >= minVal)
      }
      if (state.inFilter) {
        const [col, allowed] = state.inFilter
        filtered = filtered.filter((row) =>
          allowed.includes(String(row[col as keyof UpcomingEventDbRow]))
        )
      }
      if (state.orders.length > 0) {
        filtered.sort((a, b) => {
          for (const { column, ascending } of state.orders) {
            const aVal = String(a[column as keyof UpcomingEventDbRow] ?? '')
            const bVal = String(b[column as keyof UpcomingEventDbRow] ?? '')
            if (aVal !== bVal) {
              return ascending ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal)
            }
          }
          return 0
        })
      }

      resolve({ data: filtered, error: null })
    },
  }

  const client = {
    from: jest.fn((table: string) => {
      state.table = table
      return builder
    }),
  }

  mockCreateClient.mockReturnValue(client as unknown as ReturnType<typeof createClient>)
  return { client, builder, state }
}

const VALID_TOKEN = 'throughline-test-secret-token-123'
const VALID_SUPABASE_URL = 'https://example.supabase.co'
const VALID_SUPABASE_SECRET = 'sb_secret_test_key_value'

const FIXTURE_ROWS: UpcomingEventDbRow[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    title: 'Past Dinner',
    start_date: '2026-12-10',
    end_date: '2026-12-10',
    status: 'definitely',
    url: 'https://example.com/past',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    title: 'Ongoing Ski Trip',
    start_date: '2026-12-12',
    end_date: '2026-12-16',
    status: 'tickets',
    url: 'https://example.com/ski',
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    title: 'Ends Today Brunch',
    start_date: '2026-12-13',
    end_date: '2026-12-14',
    status: 'definitely',
    url: null,
  },
  {
    id: '44444444-4444-4444-8444-444444444444',
    title: 'Tentative Concert',
    start_date: '2026-12-20',
    end_date: '2026-12-20',
    status: 'maybe',
    url: '   ',
  },
  {
    id: '55555555-5555-4555-8555-555555555555',
    title: 'New Years Trip',
    start_date: '2026-12-30',
    end_date: '2027-01-02',
    status: 'tickets',
    url: 'https://example.com/nye',
  },
]

function makeRequest(query = '?from=2026-12-14', authHeader?: string | null): Request {
  const headers = new Headers()
  if (authHeader !== undefined && authHeader !== null) {
    headers.set('Authorization', authHeader)
  }
  return new Request(`https://side-by-side-two.vercel.app/api/upcoming${query}`, {
    method: 'GET',
    headers,
  })
}

describe('GET /api/upcoming', () => {
  const originalEnv = process.env

  beforeEach(() => {
    jest.clearAllMocks()
    process.env = {
      ...originalEnv,
      THROUGHLINE_API_TOKEN: VALID_TOKEN,
      NEXT_PUBLIC_SUPABASE_URL: VALID_SUPABASE_URL,
      SUPABASE_SECRET_KEY: VALID_SUPABASE_SECRET,
    }
  })

  afterAll(() => {
    process.env = originalEnv
  })

  describe('authentication', () => {
    it('rejects requests with missing Authorization header', async () => {
      const response = await GET(makeRequest('?from=2026-12-14'))

      expect(response.status).toBe(401)
      expect(response.headers.get('www-authenticate')).toBe('Bearer')
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(mockCreateClient).not.toHaveBeenCalled()
    })

    it('rejects requests with invalid bearer token', async () => {
      const response = await GET(makeRequest('?from=2026-12-14', 'Bearer wrong-token'))

      expect(response.status).toBe(401)
      expect(response.headers.get('www-authenticate')).toBe('Bearer')
      expect(mockCreateClient).not.toHaveBeenCalled()
    })

    it('rejects requests with non-Bearer scheme or empty token', async () => {
      const basicRes = await GET(makeRequest('?from=2026-12-14', `Basic ${VALID_TOKEN}`))
      const emptyRes = await GET(makeRequest('?from=2026-12-14', 'Bearer '))

      expect(basicRes.status).toBe(401)
      expect(emptyRes.status).toBe(401)
      expect(mockCreateClient).not.toHaveBeenCalled()
    })

    it('checks authentication before validating query parameters', async () => {
      const response = await GET(makeRequest('?from=not-a-date'))

      expect(response.status).toBe(401)
    })

    it('fails closed with 500 when THROUGHLINE_API_TOKEN is not configured', async () => {
      delete process.env.THROUGHLINE_API_TOKEN

      const response = await GET(makeRequest('?from=2026-12-14', `Bearer ${VALID_TOKEN}`))

      expect(response.status).toBe(500)
      expect(mockCreateClient).not.toHaveBeenCalled()
    })
  })

  describe('date validation', () => {
    it.each([
      ['missing from parameter', ''],
      ['empty from parameter', '?from='],
      ['US date format', '?from=12/14/2026'],
      ['unpadded month/day', '?from=2026-1-5'],
      ['full ISO timestamp', '?from=2026-12-14T00:00:00Z'],
      ['non-date string', '?from=tomorrow'],
      ['invalid February date', '?from=2026-02-30'],
      ['non-leap year Feb 29', '?from=2025-02-29'],
      ['invalid month 13', '?from=2026-13-01'],
      ['invalid April 31', '?from=2026-04-31'],
    ])('returns 400 for %s (%s)', async (_label, query) => {
      const response = await GET(makeRequest(query, `Bearer ${VALID_TOKEN}`))

      expect(response.status).toBe(400)
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(mockCreateClient).not.toHaveBeenCalled()
    })

    it('accepts a valid leap day date', async () => {
      createInMemorySupabaseMock([])

      const response = await GET(makeRequest('?from=2024-02-29', `Bearer ${VALID_TOKEN}`))

      expect(response.status).toBe(200)
      expect(await response.json()).toEqual([])
    })
  })

  describe('successful reads, ongoing events, tentative plans, and empty results', () => {
    it('returns upcoming and ongoing events across all statuses with the exact response shape', async () => {
      const { state } = createInMemorySupabaseMock(FIXTURE_ROWS)

      const response = await GET(makeRequest('?from=2026-12-14', `Bearer ${VALID_TOKEN}`))

      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(mockCreateClient).toHaveBeenCalledWith(
        VALID_SUPABASE_URL,
        VALID_SUPABASE_SECRET,
        expect.objectContaining({
          auth: { autoRefreshToken: false, persistSession: false },
        })
      )
      expect(state.table).toBe('upcoming_events')
      expect(state.gteFilter).toEqual(['end_date', '2026-12-14'])
      expect(state.inFilter).toEqual(['status', ['tickets', 'definitely', 'maybe']])

      const body = await response.json()
      expect(body).toEqual([
        {
          id: '22222222-2222-4222-8222-222222222222',
          title: 'Ongoing Ski Trip',
          startDate: '2026-12-12',
          endDate: '2026-12-16',
          status: 'tickets',
          url: 'https://example.com/ski',
        },
        {
          id: '33333333-3333-4333-8333-333333333333',
          title: 'Ends Today Brunch',
          startDate: '2026-12-13',
          endDate: '2026-12-14',
          status: 'definitely',
          url: null,
        },
        {
          id: '44444444-4444-4444-8444-444444444444',
          title: 'Tentative Concert',
          startDate: '2026-12-20',
          endDate: '2026-12-20',
          status: 'maybe',
          url: null,
        },
        {
          id: '55555555-5555-4555-8555-555555555555',
          title: 'New Years Trip',
          startDate: '2026-12-30',
          endDate: '2027-01-02',
          status: 'tickets',
          url: 'https://example.com/nye',
        },
      ])

      // Verify exact keys on every item
      for (const item of body) {
        expect(Object.keys(item).sort()).toEqual([
          'endDate',
          'id',
          'startDate',
          'status',
          'title',
          'url',
        ])
        expect(typeof item.id).toBe('string')
      }
    })

    it('includes multiday ongoing events already underway and excludes past events', async () => {
      createInMemorySupabaseMock(FIXTURE_ROWS)

      const response = await GET(makeRequest('?from=2026-12-15', `Bearer ${VALID_TOKEN}`))
      const body = await response.json()

      expect(response.status).toBe(200)
      expect(body.map((e: { title: string }) => e.title)).toEqual([
        'Ongoing Ski Trip',
        'Tentative Concert',
        'New Years Trip',
      ])
    })

    it('preserves tentative (maybe) plans alongside tickets and definitely', async () => {
      createInMemorySupabaseMock(FIXTURE_ROWS)

      const response = await GET(makeRequest('?from=2026-12-14', `Bearer ${VALID_TOKEN}`))
      const body = await response.json()

      const statuses = body.map((e: { status: string }) => e.status)
      expect(statuses).toContain('tickets')
      expect(statuses).toContain('definitely')
      expect(statuses).toContain('maybe')
    })

    it('returns 200 with [] when no plans match', async () => {
      createInMemorySupabaseMock(FIXTURE_ROWS)

      const response = await GET(makeRequest('?from=2028-01-01', `Bearer ${VALID_TOKEN}`))

      expect(response.status).toBe(200)
      expect(await response.json()).toEqual([])
    })
  })

  describe('server configuration and database errors', () => {
    it('returns 500 if SUPABASE_SECRET_KEY is missing or is a publishable key', async () => {
      process.env.SUPABASE_SECRET_KEY = 'sb_publishable_not_a_secret'
      const pubRes = await GET(makeRequest('?from=2026-12-14', `Bearer ${VALID_TOKEN}`))
      expect(pubRes.status).toBe(500)

      delete process.env.SUPABASE_SECRET_KEY
      const missingRes = await GET(makeRequest('?from=2026-12-14', `Bearer ${VALID_TOKEN}`))
      expect(missingRes.status).toBe(500)
      expect(mockCreateClient).not.toHaveBeenCalled()
    })

    it('returns 500 when Supabase query fails', async () => {
      createInMemorySupabaseMock([], { error: new Error('connection refused') })

      const response = await GET(makeRequest('?from=2026-12-14', `Bearer ${VALID_TOKEN}`))

      expect(response.status).toBe(500)
    })
  })
})
