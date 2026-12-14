import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { logApiError } from '@/lib/logger'
import {
  UPCOMING_FEED_STATUSES,
  UpcomingEventDbRow,
  extractBearerToken,
  isPrivilegedSupabaseKey,
  isValidDateString,
  mapRowToFeedEvent,
  verifyBearerToken,
} from '@/lib/upcoming-feed'

export const dynamic = 'force-dynamic'

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
}

export async function GET(request: Request) {
  const expectedToken = process.env.THROUGHLINE_API_TOKEN?.trim()
  if (!expectedToken) {
    logApiError('THROUGHLINE_API_TOKEN is not configured', request)
    return NextResponse.json(
      { error: 'Upcoming feed is not configured' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  const providedToken = extractBearerToken(request.headers.get('authorization'))
  if (!verifyBearerToken(providedToken, expectedToken)) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      {
        status: 401,
        headers: {
          ...NO_STORE_HEADERS,
          'WWW-Authenticate': 'Bearer',
        },
      }
    )
  }

  const { searchParams } = new URL(request.url)
  const from = searchParams.get('from')
  if (!from || !isValidDateString(from)) {
    return NextResponse.json(
      { error: 'Invalid or missing "from" query parameter. Expected YYYY-MM-DD.' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY?.trim()

  if (!supabaseUrl || !supabaseSecretKey || !isPrivilegedSupabaseKey(supabaseSecretKey)) {
    logApiError('Supabase server credentials are not configured for upcoming feed', request, undefined, {
      hasSupabaseUrl: Boolean(supabaseUrl),
      hasSecretKey: Boolean(supabaseSecretKey),
    })
    return NextResponse.json(
      { error: 'Database credentials are not configured' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseSecretKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })

    const { data, error } = await supabase
      .from('upcoming_events')
      .select('id, title, start_date, end_date, status, url')
      .gte('end_date', from)
      .in('status', [...UPCOMING_FEED_STATUSES])
      .order('start_date', { ascending: true })
      .order('end_date', { ascending: true })
      .order('id', { ascending: true })

    if (error) {
      logApiError('Failed to fetch upcoming events for feed', request, error, { from })
      return NextResponse.json(
        { error: 'Failed to fetch upcoming events' },
        { status: 500, headers: NO_STORE_HEADERS }
      )
    }

    const events = ((data as UpcomingEventDbRow[] | null) ?? []).map(mapRowToFeedEvent)
    return NextResponse.json(events, {
      status: 200,
      headers: NO_STORE_HEADERS,
    })
  } catch (error) {
    logApiError(
      'Unexpected error in upcoming feed endpoint',
      request,
      error instanceof Error ? error : new Error(String(error)),
      { from }
    )
    return NextResponse.json(
      { error: 'Failed to fetch upcoming events' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}
