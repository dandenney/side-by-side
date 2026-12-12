'use client'

import { useEffect, useMemo, useState } from 'react'
import { Calendar, Check, ExternalLink, MapPin, Plus } from 'lucide-react'
import {
  estimateDriveHours,
  formatDriveLabel,
  formatEventDates,
  formatEventLocation,
  GOLF_EVENT_CATEGORY_LABELS,
  GOLF_EVENTS_FEED_URL,
  GOLF_EVENTS_MAP_URL,
  GolfEventCategory,
  isAlreadyInUpcoming,
  NASHVILLE,
  RegionalGolfEvent,
  RegionalGolfEventsFeed,
  toUpcomingForm,
} from '@/lib/golf-events'
import { createUpcomingEvent, getUpcomingEvents } from '@/services/upcomingEvents'
import { UpcomingItem } from '@/types/upcoming'

const DRIVE_OPTIONS = [3, 4, 6] as const
const CATEGORIES: GolfEventCategory[] = ['pat', 'education', 'section', 'tour']

export function GolfEventsFeed() {
  const [feed, setFeed] = useState<RegionalGolfEventsFeed | null>(null)
  const [upcoming, setUpcoming] = useState<UpcomingItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [maxHours, setMaxHours] = useState<number>(3)
  const [includeOnline, setIncludeOnline] = useState(false)
  const [category, setCategory] = useState<GolfEventCategory | 'all'>('all')
  const [savingId, setSavingId] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    Promise.all([
      fetch(GOLF_EVENTS_FEED_URL).then((r) => {
        if (!r.ok) throw new Error(`Feed returned ${r.status}`)
        return r.json() as Promise<RegionalGolfEventsFeed>
      }),
      getUpcomingEvents().catch(() => [] as UpcomingItem[]),
    ])
      .then(([data, existing]) => {
        if (!active) return
        setFeed(data)
        setUpcoming(existing)
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Could not load golf events feed')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const visible = useMemo(() => {
    if (!feed) return []
    const today = new Date().toISOString().slice(0, 10)
    return feed.events
      .map((ev) => ({
        ...ev,
        driveHours:
          !ev.virtual && ev.lat != null && ev.lng != null
            ? estimateDriveHours(NASHVILLE, { lat: ev.lat, lng: ev.lng })
            : null,
      }))
      .filter((ev) => {
        if (ev.endDate < today) return false
        if (category !== 'all' && ev.category !== category) return false
        if (ev.virtual) return includeOnline
        return ev.driveHours != null && ev.driveHours <= maxHours
      })
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
  }, [feed, maxHours, includeOnline, category])

  const handleImport = async (ev: RegionalGolfEvent) => {
    if (savingId) return
    setSavingId(ev.id)
    try {
      const created = await createUpcomingEvent(toUpcomingForm(ev))
      setUpcoming((prev) => [...prev, created])
    } catch (err) {
      console.error('Failed to add golf event to Upcoming:', err)
    } finally {
      setSavingId(null)
    }
  }

  if (loading) {
    return (
      <div className="space-y-3" role="status" aria-live="polite" aria-label="Loading regional golf events">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="card animate-pulse space-y-2 p-4">
            <div className="h-3 w-1/3 rounded-full bg-surface-2" />
            <div className="h-4 w-3/4 rounded-full bg-surface-2" />
            <div className="h-3 w-1/2 rounded-full bg-surface-2" />
          </div>
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div className="card space-y-2 p-5 text-center">
        <p className="font-display text-base font-semibold text-ink">Couldn&apos;t reach the golf events feed</p>
        <p className="text-sm text-ink-soft">{error}</p>
        <a
          href={GOLF_EVENTS_MAP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-tint px-4 text-sm font-semibold text-tint-ink"
        >
          Open Golf Events Map
          <ExternalLink className="size-4" />
        </a>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5" role="group" aria-label="Drive limit from Nashville">
          {DRIVE_OPTIONS.map((hrs) => (
            <button
              key={hrs}
              type="button"
              onClick={() => setMaxHours(hrs)}
              aria-pressed={maxHours === hrs}
              className={`min-h-[36px] rounded-full px-3 text-sm transition-colors ${
                maxHours === hrs
                  ? 'bg-hue-strong font-semibold text-on-hue'
                  : 'border border-line bg-surface font-medium text-ink-soft hover:text-ink'
              }`}
            >
              {hrs} hrs
            </button>
          ))}
          <button
            type="button"
            onClick={() => setIncludeOnline((v) => !v)}
            aria-pressed={includeOnline}
            className={`min-h-[36px] rounded-full px-3 text-sm transition-colors ${
              includeOnline
                ? 'bg-tint font-semibold text-tint-ink'
                : 'border border-line bg-surface font-medium text-ink-soft hover:text-ink'
            }`}
          >
            + Online
          </button>
        </div>

        <a
          href={GOLF_EVENTS_MAP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-tint-ink hover:underline"
        >
          Full map
          <ExternalLink className="size-3.5" />
        </a>
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
        <button
          type="button"
          onClick={() => setCategory('all')}
          aria-pressed={category === 'all'}
          className={`min-h-[36px] shrink-0 rounded-full px-3.5 py-1 text-sm transition-colors ${
            category === 'all'
              ? 'bg-hue-strong font-semibold text-on-hue'
              : 'border border-line bg-surface font-medium text-ink-soft hover:text-ink'
          }`}
        >
          All
        </button>
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            aria-pressed={category === cat}
            className={`min-h-[36px] shrink-0 rounded-full px-3.5 py-1 text-sm transition-colors ${
              category === cat
                ? 'bg-hue-strong font-semibold text-on-hue'
                : 'border border-line bg-surface font-medium text-ink-soft hover:text-ink'
            }`}
          >
            {GOLF_EVENT_CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-tint">
            <Calendar className="size-6 text-tint-ink" />
          </div>
          <div className="space-y-1">
            <p className="font-display text-base font-semibold text-ink">
              Nothing within {maxHours} hours
            </p>
            <p className="text-sm text-ink-soft">
              Try expanding to {maxHours < 6 ? '4 or 6 hours' : 'all categories'} or toggling online PGA seminars.
            </p>
          </div>
        </div>
      ) : (
        <ul className="space-y-3">
          {visible.map((ev) => {
            const added = isAlreadyInUpcoming(ev, upcoming)
            const isSaving = savingId === ev.id
            return (
              <li key={ev.id} className="card space-y-2.5 p-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="rounded-full bg-tint px-2.5 py-0.5 font-semibold text-tint-ink">
                    {GOLF_EVENT_CATEGORY_LABELS[ev.category]}
                  </span>
                  <span className="font-medium text-ink-faint tabular-nums">
                    {ev.virtual
                      ? 'Online'
                      : ev.driveHours != null
                        ? formatDriveLabel(ev.driveHours)
                        : ''}
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-base font-semibold leading-snug text-ink">
                    {ev.title}
                  </h3>
                  <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-ink-soft">
                    <Calendar className="size-3.5 shrink-0 text-ink-faint" />
                    {formatEventDates(ev.startDate, ev.endDate)}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-soft">
                    <MapPin className="size-3.5 shrink-0 text-ink-faint" />
                    {formatEventLocation(ev)}
                  </p>
                </div>

                <p className="text-xs text-ink-faint">
                  {[
                    ev.source,
                    ev.registrationDeadline ? `Reg closes ${ev.registrationDeadline}` : '',
                    typeof ev.openSpots === 'number'
                      ? `${ev.openSpots} spot${ev.openSpots === 1 ? '' : 's'} open`
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {added ? (
                    <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-tint px-4 text-sm font-semibold text-tint-ink">
                      <Check className="size-4" />
                      In Upcoming
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleImport(ev)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-hue-strong px-4 text-sm font-semibold text-on-hue transition-opacity disabled:opacity-60"
                    >
                      <Plus className="size-4" />
                      {isSaving ? 'Adding…' : 'Add to Upcoming'}
                    </button>
                  )}

                  <a
                    href={ev.registerUrl || ev.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-sm font-medium text-ink-soft hover:text-ink"
                  >
                    {ev.registerUrl ? 'Register' : 'Details'}
                    <ExternalLink className="size-3.5" />
                  </a>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
