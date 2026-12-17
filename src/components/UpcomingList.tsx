'use client'

import { useState, useEffect } from 'react'
import { UpcomingItem, UpcomingItemForm } from '@/types/upcoming'
import { Plus, Trash2, Edit2, X, Link, Calendar as CalendarIcon, MapPin } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useScrollLock } from '@/lib/scroll-lock'
import { DURATION, EASE } from '@/lib/motion'
import { getUpcomingEvents, createUpcomingEvent, updateUpcomingEvent, deleteUpcomingEvent } from '@/services/upcomingEvents'
import { Calendar } from '@/components/ui/calendar'
import { DateRange } from 'react-day-picker'
import Image from 'next/image'
import { logComponentError } from '@/lib/logger'
import { SheetDialog } from '@/components/ui/sheet-dialog'
import { itemTitle, linkHost } from '@/lib/url-item-title'
import { parseUpcomingImportParams } from '@/lib/upcoming-import'
import { FeatureErrorBoundary, ComponentErrorBoundary } from './ErrorBoundaries'

const parseDate = (dateStr: string) => {
  const [year, month, day] = dateStr.split('-')
  return new Date(parseInt(year), parseInt(month) - 1, parseInt(day))
}

/** Local YYYY-MM-DD, the same shape events are stored in */
const toKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

const formatDate = (dateStr: string) =>
  parseDate(dateStr).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

const formatLongDate = (dateStr: string) =>
  parseDate(dateStr).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })

const daysFromToday = (dateStr: string) => {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((parseDate(dateStr).getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

/** "Tomorrow", "In 3 weeks", "Happening now": how far off an event is */
const formatDateDifference = (startDate: string, endDate: string = startDate) => {
  const diffDays = daysFromToday(startDate)

  if (diffDays < 0) return daysFromToday(endDate) >= 0 ? 'Happening now' : 'Past event'
  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Tomorrow'
  if (diffDays < 7) return `In ${diffDays} days`
  if (diffDays < 14) return 'Next week'
  if (diffDays < 56) return `In ${Math.round(diffDays / 7)} weeks`
  if (diffDays < 345) return `In ${Math.round(diffDays / 30)} months`
  return diffDays < 548 ? 'In a year' : `In ${Math.round(diffDays / 365)} years`
}

/** Card line under the title: "Sat · Tomorrow", or "Sat – Sun · Next week" */
const whenLine = (item: Pick<UpcomingItem, 'startDate' | 'endDate'>) => {
  const weekday = (dateStr: string) => parseDate(dateStr).toLocaleDateString('en-US', { weekday: 'short' })
  const shortDate = (dateStr: string) =>
    parseDate(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const span = daysFromToday(item.endDate) - daysFromToday(item.startDate)
  const days =
    span <= 0
      ? weekday(item.startDate)
      : span < 7
        ? `${weekday(item.startDate)} – ${weekday(item.endDate)}`
        : `${weekday(item.startDate)}, until ${shortDate(item.endDate)}`
  return `${days} · ${formatDateDifference(item.startDate, item.endDate)}`
}

/** Unfurled event titles carry the ticket site's name; trim it for display */
const eventTitle = (item: Pick<UpcomingItem, 'title' | 'url'>) => itemTitle(item)

const STATUS_LABELS: Record<UpcomingItem['status'], string> = {
  tickets: 'Tickets!',
  definitely: 'Definitely',
  maybe: 'Maybe',
}

/** Calendar-page tile: month over day, the first thing the eye lands on */
function DateTile({ dateStr }: { dateStr: string }) {
  const date = parseDate(dateStr)
  return (
    <div
      aria-hidden
      className="flex w-12 shrink-0 flex-col items-center rounded-xl bg-tint py-1.5 text-tint-ink"
    >
      <span className="text-[11px] font-bold uppercase leading-tight tracking-wide">
        {date.toLocaleDateString('en-US', { month: 'short' })}
      </span>
      <span className="font-display text-2xl font-bold leading-none tabular-nums">
        {date.getDate()}
      </span>
    </div>
  )
}

const initialFormState: UpcomingItemForm = {
  title: '',
  description: '',
  url: '',
  imageUrl: '',
  location: '',
  startDate: '',
  endDate: '',
  status: 'definitely'
}

// Closing is the system responding, so it's quicker than opening
const modalContentVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: DURATION.enter, ease: EASE.outQuart } },
  exit: { opacity: 0, transition: { duration: DURATION.exit, ease: EASE.outQuart } },
}

export default function UpcomingList() {
  const [items, setItems] = useState<UpcomingItem[]>([])
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedItem, setSelectedItem] = useState<UpcomingItem | null>(null)
  const [editingItem, setEditingItem] = useState<UpcomingItem | null>(null)
  const [formData, setFormData] = useState<UpcomingItemForm>(initialFormState)
  const [isFetchingMeta, setIsFetchingMeta] = useState(false)
  const [metaError, setMetaError] = useState<string | null>(null)
  const [inferredDateSource, setInferredDateSource] = useState<string | null>(null)
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined)
  const [calendarMonth, setCalendarMonth] = useState<Date>(new Date())
  const [isCalendarOpen, setIsCalendarOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  useEffect(() => {
    loadUpcomingEvents()
  }, [])

  // Support deep-link import (e.g. from golf-events-map's "Add to Side by Side" button)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const imported = parseUpcomingImportParams(window.location.search)
    if (!imported) return

    setEditingItem(null)
    setFormData(imported)
    if (imported.startDate) {
      const from = parseDate(imported.startDate)
      const to = imported.endDate ? parseDate(imported.endDate) : from
      setDateRange({ from, to })
      setCalendarMonth(from)
    }
    setIsModalOpen(true)
    window.history.replaceState(null, '', window.location.pathname)
  }, [])

  useScrollLock(Boolean(selectedItem) || isModalOpen || isCalendarOpen)

  const loadUpcomingEvents = async () => {
    try {
      setIsLoading(true)
      const events = await getUpcomingEvents()
      // Sort events by start date
      const sortedEvents = events.sort((a, b) => {
        const dateA = new Date(a.startDate)
        const dateB = new Date(b.startDate)
        return dateA.getTime() - dateB.getTime()
      })
      setItems(sortedEvents)
    } catch (error) {
      logComponentError('Failed to load upcoming events', 'UpcomingList', error as Error)
    } finally {
      setIsLoading(false)
    }
  }

  const fetchMetaData = async (url: string) => {
    try {
      setMetaError(null)
      const response = await fetch(`/api/meta?url=${encodeURIComponent(url)}`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
        },
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to fetch metadata')
      }

      const data = await response.json()
      return data
    } catch (error) {
      logComponentError('Failed to fetch metadata', 'UpcomingList', error as Error, { url })
      setMetaError(error instanceof Error ? error.message : 'Failed to fetch metadata')
      return null
    }
  }

  const handleInputChange = async (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))

    // If URL is changed, fetch metadata
    if (name === 'url' && value) {
      setIsFetchingMeta(true)
      const metaData = await fetchMetaData(value)
      if (metaData) {
        setFormData(prev => ({
          ...prev,
          title: metaData.title || prev.title,
          description: metaData.description || prev.description,
          imageUrl: metaData.image || prev.imageUrl,
        }))
        // Only suggest a date when the user hasn't already picked one.
        if (metaData.startDate && !formData.startDate) {
          applyInferredDates(metaData.startDate, metaData.endDate, metaData.dateSource)
        }
      }
      setIsFetchingMeta(false)
    }
  }

  const applyInferredDates = (startDate: string, endDate: string | null, source: string | null) => {
    const toLocalDate = (value: string) => {
      const [year, month, day] = value.split('-').map(Number)
      return new Date(year, month - 1, day)
    }

    const resolvedEnd = endDate || startDate
    setDateRange({ from: toLocalDate(startDate), to: toLocalDate(resolvedEnd) })
    setCalendarMonth(toLocalDate(startDate))
    setFormData(prev => ({ ...prev, startDate, endDate: resolvedEnd }))
    setInferredDateSource(source)
  }

  const handleDateSelect = (range: DateRange | undefined, selectedDay?: Date) => {
    // A hand-picked date is no longer a suggestion.
    setInferredDateSource(null)

    let next: DateRange | undefined = range
    if (selectedDay) {
      if (!dateRange?.from || dateRange.to) {
        // Start a fresh selection when nothing is picked or a complete range is already set
        next = { from: selectedDay, to: undefined }
      } else if (selectedDay.getTime() < dateRange.from.getTime()) {
        next = { from: selectedDay, to: dateRange.from }
      } else {
        next = { from: dateRange.from, to: selectedDay }
      }
    }

    setDateRange(next)
    if (next?.from) {
      const start = toKey(next.from)
      const end = toKey(next.to ?? next.from)
      setFormData(prev => ({
        ...prev,
        startDate: start,
        endDate: end,
      }))
    } else {
      setFormData(prev => ({
        ...prev,
        startDate: '',
        endDate: '',
      }))
    }
  }

  // When opening the add modal, start with no date selected
  const openAddModal = () => {
    setDateRange(undefined) // No default date
    setCalendarMonth(new Date()) // Reset to current month
    setFormData(initialFormState) // Reset form
    setInferredDateSource(null)
    setEditingItem(null)
    setIsModalOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      // Ensure startDate and endDate are set
      let startDate = formData.startDate
      let endDate = formData.endDate
      if (!startDate || !endDate) {
        // If no date selected, default to today for both
        const today = toKey(new Date())
        startDate = today
        endDate = today
      }
      const submitData = { ...formData, startDate, endDate }
      if (editingItem) {
        const updatedItem = await updateUpcomingEvent(editingItem.id, submitData)
        setItems(prev => {
          const updated = prev.map(item => item.id === updatedItem.id ? updatedItem : item)
          return updated.sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())
        })
        if (selectedItem?.id === editingItem.id) {
          setSelectedItem(updatedItem)
        }
      } else {
        const newItem = await createUpcomingEvent(submitData)
        setItems(prev => {
          const updated = [...prev, newItem]
          return updated.sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())
        })
      }
      setIsModalOpen(false)
      setFormData(initialFormState)
      setEditingItem(null)
    } catch (error) {
      logComponentError('Failed to save event', 'UpcomingList', error as Error, { 
        action: editingItem ? 'update' : 'create',
        eventId: editingItem?.id,
        title: formData.title 
      })
    }
  }

  const handleEdit = (item: UpcomingItem) => {
    setEditingItem(item)
    setInferredDateSource(null)
    setFormData({
      title: item.title,
      description: item.description || '',
      url: item.url || '',
      imageUrl: item.imageUrl || '',
      location: item.location || '',
      startDate: item.startDate,
      endDate: item.endDate,
      status: item.status,
    })
    // Set the date range for the calendar
    const [startYear, startMonth, startDay] = item.startDate.split('-')
    const [endYear, endMonth, endDay] = item.endDate.split('-')
    setDateRange({
      from: new Date(parseInt(startYear), parseInt(startMonth) - 1, parseInt(startDay)),
      to: new Date(parseInt(endYear), parseInt(endMonth) - 1, parseInt(endDay))
    })
    // Open the picker on the event's month, not today's
    setCalendarMonth(new Date(parseInt(startYear), parseInt(startMonth) - 1, 1))
    setIsModalOpen(true)
  }

  const handleDelete = async (id: string) => {
    try {
      await deleteUpcomingEvent(id)
      setItems(prev => prev.filter(item => item.id !== id))
    } catch (error) {
      logComponentError('Failed to delete event', 'UpcomingList', error as Error, { eventId: id })
    }
  }

  const handleCardClick = (item: UpcomingItem) => {
    setSelectedItem(item)
  }

  const handleCloseModal = () => {
    setSelectedItem(null)
    setConfirmingDelete(false)
    setEditingItem(null)
    setIsModalOpen(false)
    setDateRange(undefined)
  }

  const todayKey = toKey(new Date())
  const currentYear = todayKey.slice(0, 4)
  // Anything that hasn't ended yet is upcoming; the rest sinks to the bottom
  const upcoming = items.filter((item) => item.endDate >= todayKey)
  const past = items.filter((item) => item.endDate < todayKey).reverse()
  const groups = [
    ...Array.from(new Set(upcoming.map((item) => item.startDate.slice(0, 4)))).map((year) => ({
      key: year,
      // This year needs no heading; later years do, since the tiles omit it
      label: year <= currentYear ? null : year,
      events: upcoming.filter((item) => item.startDate.slice(0, 4) === year),
      isPast: false,
    })),
    ...(past.length ? [{ key: 'past', label: 'Earlier', events: past, isPast: true }] : []),
  ]

  return (
    <FeatureErrorBoundary featureName="Upcoming Events">
      <div className="mx-auto w-full max-w-md pb-32 md:max-w-2xl">
        <ComponentErrorBoundary>
          {isLoading ? (
            <div className="space-y-3" role="status" aria-live="polite" aria-label="Loading upcoming events">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="card flex animate-pulse items-center gap-3 p-3">
                  <div className="h-14 w-12 rounded-xl bg-surface-2" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-3/4 rounded-full bg-surface-2" />
                    <div className="h-3.5 w-1/2 rounded-full bg-surface-2" />
                  </div>
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-4 py-20 text-center">
              <div className="flex size-16 items-center justify-center rounded-full bg-tint">
                <CalendarIcon className="size-7 text-tint-ink" />
              </div>
              <div className="space-y-1">
                <p className="font-display text-lg font-semibold text-ink">Nothing on the calendar</p>
                <p className="text-sm text-ink-soft">Add the next thing you two are excited about.</p>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {groups.map((group) => (
                <section key={group.key} className={group.isPast ? 'opacity-70' : undefined}>
                  {group.label && (
                    <h2 className="mb-2 px-1 font-display text-sm font-bold uppercase tracking-wider text-hue">
                      {group.label}
                    </h2>
                  )}
                  <div className="space-y-3" role="list">
                    {group.events.map((item) => (
                      <motion.div
                        key={item.id}
                        role="listitem"
                        className="card cursor-pointer overflow-hidden transition-shadow duration-150 hover:shadow-pop"
                        onClick={() => handleCardClick(item)}
                      >
                        <div className="flex items-center gap-3 p-3">
                          <DateTile dateStr={item.startDate} />
                          <div className="min-w-0 flex-1 space-y-1">
                            <h3 className="line-clamp-2 font-display text-[17px] font-semibold leading-snug text-ink">
                              {eventTitle(item)}
                            </h3>
                            <p className="text-sm tabular-nums text-ink-soft">
                              {group.isPast ? formatDate(item.startDate) : whenLine(item)}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                                  item.status === 'tickets'
                                    ? 'bg-hue-strong text-on-hue'
                                    : item.status === 'definitely'
                                      ? 'bg-tint text-tint-ink'
                                      : 'border border-line bg-surface-2 text-ink-soft'
                                }`}
                              >
                                {STATUS_LABELS[item.status]}
                              </span>
                              {item.location && (
                                <span className="flex min-w-0 items-center gap-1 text-sm text-ink-faint">
                                  <MapPin className="size-3.5 shrink-0" />
                                  <span className="truncate">{item.location}</span>
                                </span>
                              )}
                            </div>
                          </div>
                          {item.imageUrl && (
                            <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-surface-2">
                              <Image src={item.imageUrl} alt="" fill className="object-cover" sizes="64px" />
                            </div>
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </ComponentErrorBoundary>

      {/* Add Item Button */}
      <motion.button
        onClick={openAddModal}
        whileTap={{ scale: 0.92 }}
        className="fixed bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] right-4 z-30 flex size-14 items-center justify-center rounded-full bg-hue-strong text-on-hue shadow-pop md:bottom-8 md:right-8"
        aria-label="Add new event"
      >
        <Plus className="size-6" />
      </motion.button>

      {/* Event detail: sized by its content, anchored to the bottom on phones */}
      <AnimatePresence>
        {selectedItem && !isModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: DURATION.exit, ease: EASE.outQuart }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 md:items-center md:p-4"
            onClick={handleCloseModal}
          >
            <motion.div
              variants={modalContentVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              role="dialog"
              aria-modal="true"
              aria-label={eventTitle(selectedItem)}
              className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-surface shadow-pop md:max-w-lg md:rounded-3xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                <div className="relative">
                  {selectedItem.imageUrl && (
                    <div className="relative w-full overflow-hidden bg-surface-2" style={{ aspectRatio: '16/9' }}>
                      <Image
                        src={selectedItem.imageUrl}
                        alt=""
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, 32rem"
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    aria-label="Close"
                    className={`absolute right-3 top-3 flex size-11 items-center justify-center rounded-full text-ink ${
                      selectedItem.imageUrl ? 'bg-surface shadow-soft' : 'bg-surface-2'
                    }`}
                  >
                    <X className="size-5" />
                  </button>
                </div>

                <div className="space-y-4 p-5">
                  {/* Leave room for the close button when there's no photo */}
                  <div className={`space-y-2 ${selectedItem.imageUrl ? '' : 'pr-12'}`}>
                    <p className="text-xs font-bold uppercase tracking-wide text-hue">
                      {formatDateDifference(selectedItem.startDate, selectedItem.endDate)}
                    </p>
                    <h2 className="font-display text-2xl font-semibold text-ink text-balance [overflow-wrap:anywhere]">
                      {eventTitle(selectedItem)}
                    </h2>
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        selectedItem.status === 'tickets'
                          ? 'bg-hue-strong text-on-hue'
                          : selectedItem.status === 'definitely'
                            ? 'bg-tint text-tint-ink'
                            : 'border border-line bg-surface-2 text-ink-soft'
                      }`}
                    >
                      {STATUS_LABELS[selectedItem.status]}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <p className="flex items-start gap-2 text-[15px] text-ink">
                      <CalendarIcon className="mt-0.5 size-4 shrink-0 text-ink-faint" />
                      <span className="tabular-nums">
                        {formatLongDate(selectedItem.startDate)}
                        {selectedItem.startDate !== selectedItem.endDate && (
                          <> – {formatLongDate(selectedItem.endDate)}</>
                        )}
                      </span>
                    </p>
                    {selectedItem.location && (
                      <p className="flex items-start gap-2 text-[15px] text-ink">
                        <MapPin className="mt-0.5 size-4 shrink-0 text-ink-faint" />
                        <span className="[overflow-wrap:anywhere]">{selectedItem.location}</span>
                      </p>
                    )}
                  </div>

                  {selectedItem.url && (
                    <a
                      href={selectedItem.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary w-full text-sm"
                    >
                      <Link className="size-4 shrink-0" />
                      <span className="truncate">Open {linkHost(selectedItem.url) ?? 'link'}</span>
                    </a>
                  )}

                  {selectedItem.description && (
                    <p className="text-sm text-ink-soft text-pretty [overflow-wrap:anywhere]">
                      {selectedItem.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-between gap-2 border-t border-line-soft p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:pb-3">
                {/* Two taps to delete: the first only arms it */}
                <button
                  type="button"
                  onClick={() => {
                    if (!confirmingDelete) {
                      setConfirmingDelete(true)
                      return
                    }
                    handleDelete(selectedItem.id)
                    handleCloseModal()
                  }}
                  onBlur={() => setConfirmingDelete(false)}
                  className={`flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors duration-150 ${
                    confirmingDelete
                      ? 'bg-red-600 text-white'
                      : 'text-ink-faint hover:bg-surface-2 hover:text-red-600'
                  }`}
                >
                  <Trash2 className="size-4" />
                  {confirmingDelete ? 'Tap again to delete' : 'Delete'}
                </button>
                <button
                  type="button"
                  onClick={() => handleEdit(selectedItem)}
                  className="btn-quiet px-4 text-sm"
                >
                  <Edit2 className="size-4" />
                  Edit
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add/Edit Event Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <SheetDialog label={editingItem ? 'Edit event' : 'Add an event'} onClose={handleCloseModal}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-xl font-semibold text-ink">
                  {editingItem ? 'Edit event' : 'Add an event'}
                </h2>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  aria-label="Close"
                  className="-mr-2 flex size-11 items-center justify-center rounded-full text-ink-faint hover:bg-surface-2 hover:text-ink-soft"
                >
                  <X className="size-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* The link comes first: pasting one fills in most of the rest */}
                <div>
                  <label htmlFor="url" className="field-label">
                    Link
                  </label>
                  <div className="relative">
                    <input
                      id="url"
                      type="url"
                      name="url"
                      value={formData.url}
                      onChange={handleInputChange}
                      className="field pr-11"
                      placeholder="Paste the event or ticket page"
                      autoCapitalize="none"
                      autoCorrect="off"
                    />
                    {isFetchingMeta && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        <div className="size-5 animate-spin rounded-full border-2 border-line border-t-hue"></div>
                      </div>
                    )}
                  </div>
                  {metaError ? (
                    <p className="mt-1 text-sm text-ink-soft">
                      Couldn&apos;t read that page. Fill in the details by hand.
                    </p>
                  ) : (
                    !editingItem &&
                    !formData.url && (
                      <p className="mt-1 text-sm text-ink-faint">Optional. Fills in the title, photo and date.</p>
                    )
                  )}
                </div>

                <div>
                  <label htmlFor="title" className="field-label">
                    Title *
                  </label>
                  <input
                    id="title"
                    type="text"
                    name="title"
                    value={formData.title}
                    onChange={handleInputChange}
                    required
                    className="field"
                  />
                </div>

                <div>
                  <label className="field-label">
                    Date *
                  </label>

                  <button
                    type="button"
                    onClick={() => setIsCalendarOpen(true)}
                    className="field text-left"
                  >
                    <CalendarIcon className="inline mr-2 h-4 w-4" />
                    {dateRange?.from ? (
                      dateRange?.to && dateRange.from.getTime() !== dateRange.to.getTime() ? (
                        <>
                          {formatDate(toKey(dateRange.from))} – {formatDate(toKey(dateRange.to))}
                        </>
                      ) : (
                        formatDate(toKey(dateRange.from))
                      )
                    ) : (
                      <span className="text-ink-faint">Tap to pick a date</span>
                    )}
                  </button>

                  {inferredDateSource && (
                    <p className="mt-1 text-sm text-ink-soft">
                      {inferredDateSource === 'text'
                        ? 'Guessed from the page text — double-check it.'
                        : 'Found on the linked page — tap to change.'}
                    </p>
                  )}

                  {/* Calendar Modal: fades and settles in over the add-event dialog
                      instead of popping; centered, so no transform origin */}
                  <AnimatePresence>
                  {isCalendarOpen && (
                    <motion.div
                      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
                      onClick={() => setIsCalendarOpen(false)}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1, transition: { duration: DURATION.enter, ease: EASE.outQuart } }}
                      exit={{ opacity: 0, transition: { duration: DURATION.exit, ease: EASE.outQuart } }}
                    >
                      <motion.div
                        className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-surface shadow-pop"
                        onClick={(e) => e.stopPropagation()}
                        initial={{ opacity: 0, scale: 0.97 }}
                        animate={{ opacity: 1, scale: 1, transition: { duration: DURATION.enter, ease: EASE.outQuart } }}
                        exit={{ opacity: 0, scale: 0.97, transition: { duration: DURATION.exit, ease: EASE.outQuart } }}
                      >
                        <div className="border-b border-line-soft p-4">
                          <div className="mb-3 flex items-center justify-between">
                            <h3 className="font-display font-semibold text-ink">Pick a date</h3>
                            <button
                              type="button"
                              onClick={() => setIsCalendarOpen(false)}
                              aria-label="Close calendar"
                              className="flex size-10 items-center justify-center rounded-full text-ink-faint hover:bg-surface-2"
                            >
                              <X className="size-4" />
                            </button>
                          </div>
                          <p className="mb-3 text-sm text-ink-soft">
                            Tap once for a single day, tap a second date for a range.
                          </p>
                          {/* Quick month jumps */}
                          <div className="flex gap-1 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                const nextMonth = new Date(calendarMonth)
                                nextMonth.setMonth(nextMonth.getMonth() + 1)
                                setCalendarMonth(nextMonth)
                              }}
                              className="rounded-full bg-surface-2 px-3 py-1.5 font-medium text-ink-soft hover:text-ink"
                            >
                              Next Month
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const nextQuarter = new Date(calendarMonth)
                                nextQuarter.setMonth(nextQuarter.getMonth() + 3)
                                setCalendarMonth(nextQuarter)
                              }}
                              className="rounded-full bg-surface-2 px-3 py-1.5 font-medium text-ink-soft hover:text-ink"
                            >
                              +3 Months
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const nextYear = new Date(calendarMonth)
                                nextYear.setFullYear(nextYear.getFullYear() + 1)
                                setCalendarMonth(nextYear)
                              }}
                              className="rounded-full bg-surface-2 px-3 py-1.5 font-medium text-ink-soft hover:text-ink"
                            >
                              Next Year
                            </button>
                          </div>
                        </div>
                        <div className="flex-1 overflow-y-auto p-4">
                          <Calendar
                            mode="range"
                            required
                            month={calendarMonth}
                            onMonthChange={setCalendarMonth}
                            selected={dateRange}
                            onSelect={handleDateSelect}
                            numberOfMonths={1}
                            className="w-full"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-3 border-t border-line-soft px-4 py-3">
                          <p className="min-w-0 truncate text-sm font-medium tabular-nums text-ink-soft">
                            {dateRange?.from ? (
                              dateRange.to && dateRange.from.getTime() !== dateRange.to.getTime() ? (
                                <>
                                  {formatDate(toKey(dateRange.from))} – {formatDate(toKey(dateRange.to))}
                                </>
                              ) : (
                                formatDate(toKey(dateRange.from))
                              )
                            ) : (
                              'No date picked'
                            )}
                          </p>
                          <button
                            type="button"
                            onClick={() => setIsCalendarOpen(false)}
                            className="btn-primary shrink-0 px-5 text-sm"
                          >
                            Done
                          </button>
                        </div>
                      </motion.div>
                    </motion.div>
                  )}
                  </AnimatePresence>
                </div>

                <div>
                  <span className="field-label" id="status-label">
                    How sure are we?
                  </span>
                  <div className="flex rounded-full bg-surface-2 p-1" role="group" aria-labelledby="status-label">
                    {(['maybe', 'definitely', 'tickets'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        aria-pressed={formData.status === status}
                        onClick={() => setFormData((prev) => ({ ...prev, status }))}
                        className={`min-h-[40px] flex-1 rounded-full px-3 py-1.5 text-sm transition-colors duration-150 ${
                          formData.status === status
                            ? 'bg-tint font-semibold text-tint-ink'
                            : 'font-medium text-ink-faint hover:text-ink-soft'
                        }`}
                      >
                        {STATUS_LABELS[status]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="location" className="field-label">
                    Location
                  </label>
                  <input
                    id="location"
                    type="text"
                    name="location"
                    value={formData.location}
                    onChange={handleInputChange}
                    className="field"
                  />
                </div>

                <div>
                  <label htmlFor="description" className="field-label">
                    Description
                  </label>
                  <textarea
                    id="description"
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    className="field"
                    rows={2}
                  />
                </div>

                <div>
                  <label htmlFor="imageUrl" className="field-label">
                    Image link
                  </label>
                  <input
                    id="imageUrl"
                    type="url"
                    name="imageUrl"
                    value={formData.imageUrl}
                    onChange={handleInputChange}
                    className="field"
                  />
                </div>

                {/* Pinned to the sheet's bottom edge; the negative margin
                    cancels the sheet's own bottom padding */}
                <div className="sticky bottom-0 -mx-5 -mb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] border-t border-line-soft bg-surface px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] pt-3 md:-mb-5 md:pb-5">
                  <button
                    type="submit"
                    className="btn-primary w-full"
                  >
                    {editingItem ? 'Update' : 'Add'} Event
                  </button>
                </div>
              </form>
          </SheetDialog>
        )}
      </AnimatePresence>
      </div>
    </FeatureErrorBoundary>
  )
} 