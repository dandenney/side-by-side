'use client'

import { useEffect, useState } from 'react'
import { ChevronLeft, Film, ImageIcon, Link, MapPin, Search, Star, X } from 'lucide-react'
import { SheetDialog } from '@/components/ui/sheet-dialog'
import TagInput from './TagInput'
import { createUrlItem } from '@/lib/supabase/url-items'
import { addTagToItem } from '@/lib/supabase/tags'
import type { PlaceSearchResult } from '@/lib/google/places'
import type { MovieSearchResult } from '@/lib/movies'
import type { Tag, UrlListItem } from '@/types/url-list'

type Mode = 'place' | 'url' | 'movie'

/** What's being added, before it exists in the database */
type Draft = Pick<UrlListItem, 'url' | 'place' | 'title' | 'description' | 'imageUrl' | 'notes'> & {
  tags: Tag[]
}

const MODE_META = {
  place: { label: 'Place', icon: MapPin, placeholder: 'Search for a place', minChars: 4 },
  url: { label: 'Link', icon: Link, placeholder: 'Paste a link', minChars: 0 },
  movie: { label: 'Movie', icon: Film, placeholder: 'Search for a movie', minChars: 3 },
} as const

// The first mode is the default: Local is about places, Shares about links
const MODES: Record<'local' | 'shared', Mode[]> = {
  local: ['place', 'url'],
  shared: ['url', 'movie', 'place'],
}

const SEARCH_DEBOUNCE_MS = 350

type AddItemSheetProps = {
  listType: 'local' | 'shared'
  listId: string
  tags: Tag[]
  onCreateTag: (name: string) => Promise<Tag>
  /** Called after the item (and its tags) are saved */
  onCreated: () => void | Promise<void>
  onClose: () => void
}

/**
 * The whole add flow in one sheet: find the thing (live place/movie search,
 * or paste a link), then confirm it with a preview, tags and notes.
 * Render inside <AnimatePresence>.
 */
export function AddItemSheet({
  listType,
  listId,
  tags,
  onCreateTag,
  onCreated,
  onClose,
}: AddItemSheetProps) {
  const modes = MODES[listType]
  const [mode, setMode] = useState<Mode>(modes[0])
  const [query, setQuery] = useState('')
  const [places, setPlaces] = useState<PlaceSearchResult[]>([])
  const [movies, setMovies] = useState<MovieSearchResult[]>([])
  /** The query the current results answer; null until a search has landed */
  const [resultsFor, setResultsFor] = useState<string | null>(null)
  const [isSearching, setIsSearching] = useState(false)
  /** Result row (or 'url') whose details are being fetched */
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [showDetails, setShowDetails] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  /** True once the search field has been swapped out at least once */
  const [remounted, setRemounted] = useState(false)

  const meta = MODE_META[mode]
  const trimmed = query.trim()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Live search: wait for a pause in typing, and drop responses that a newer
  // keystroke has made stale
  useEffect(() => {
    if (mode === 'url') return
    if (trimmed.length < MODE_META[mode].minChars) {
      setPlaces([])
      setMovies([])
      setResultsFor(null)
      setIsSearching(false)
      return
    }

    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setIsSearching(true)
      setError(null)
      try {
        const endpoint = mode === 'place' ? '/api/places' : '/api/movies'
        const response = await fetch(`${endpoint}?query=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        })
        if (!response.ok) throw new Error('Search failed')
        const results = await response.json()
        if (mode === 'place') setPlaces(results)
        else setMovies(results)
        setResultsFor(trimmed)
        setIsSearching(false)
      } catch (err) {
        if (controller.signal.aborted) return
        console.error('Error searching:', err)
        setError("Search didn't go through. Try again in a moment.")
        setIsSearching(false)
      }
    }, SEARCH_DEBOUNCE_MS)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [mode, trimmed])

  const switchMode = (next: Mode) => {
    setMode(next)
    setRemounted(true)
    setQuery('')
    setPlaces([])
    setMovies([])
    setResultsFor(null)
    setError(null)
  }

  const openDraft = (next: Draft, withDetails = false) => {
    setDraft(next)
    setRemounted(true)
    setShowDetails(withDetails)
    setImageFailed(false)
    setError(null)
  }

  const pickPlace = async (place: PlaceSearchResult) => {
    if (pendingId) return
    setPendingId(place.placeId)
    setError(null)
    try {
      const response = await fetch(`/api/places?placeId=${encodeURIComponent(place.placeId)}`)
      if (!response.ok) throw new Error('Failed to get place details')
      const details = await response.json()
      openDraft({
        url: `https://www.google.com/maps/place/?q=place_id:${place.placeId}`,
        place: {
          placeId: place.placeId,
          name: place.name,
          address: place.address,
          lat: place.lat,
          lng: place.lng,
          types: place.types || [],
          rating: place.rating,
          userRatingsTotal: place.userRatingsTotal,
          priceLevel: place.priceLevel,
          website: details.website,
          phoneNumber: details.phoneNumber,
        },
        title: place.name,
        description: place.address,
        imageUrl: details.photoUrl || '',
        tags: [],
      })
    } catch (err) {
      console.error('Error loading place:', err)
      setError("Couldn't load that place. Try again.")
    } finally {
      setPendingId(null)
    }
  }

  const pickMovie = async (movie: MovieSearchResult) => {
    if (pendingId) return
    setPendingId(movie.imdbId)
    setError(null)
    try {
      const response = await fetch(`/api/movies?imdbId=${encodeURIComponent(movie.imdbId)}`)
      if (!response.ok) throw new Error('Failed to get movie details')
      const details = await response.json()

      // Movies get a "movie" tag so they can be filtered; fine to go without
      let movieTag = tags.find((t) => t.name.toLowerCase() === 'movie')
      if (!movieTag) {
        try {
          movieTag = await onCreateTag('movie')
        } catch (err) {
          console.error('Error creating movie tag:', err)
        }
      }

      openDraft({
        url: details.imdbUrl,
        title: details.title,
        description: details.plot || (details.year ? `${details.year}` : undefined),
        imageUrl: details.poster || '',
        tags: movieTag ? [movieTag] : [],
      })
    } catch (err) {
      console.error('Error loading movie:', err)
      setError("Couldn't load that movie. Try again.")
    } finally {
      setPendingId(null)
    }
  }

  const submitUrl = async (e: React.FormEvent) => {
    e.preventDefault()
    if (mode !== 'url' || !trimmed || pendingId) return
    const url = /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    let host: string
    try {
      host = new URL(url).hostname
    } catch {
      setError("That doesn't look like a link.")
      return
    }

    setPendingId('url')
    setError(null)
    let page: { title?: string; description?: string; image?: string } | null = null
    try {
      const response = await fetch(`/api/meta?url=${encodeURIComponent(url)}`, {
        headers: { Accept: 'application/json' },
      })
      if (response.ok) page = await response.json()
    } catch {
      // fall through: the link can still be saved by hand
    }
    setPendingId(null)

    // If the page couldn't be read, open the fields so it can be named by hand
    openDraft(
      {
        url,
        // The reader answers "Untitled" when a page has no title at all
        title: page?.title && page.title !== 'Untitled' ? page.title : host,
        description: page?.description || '',
        imageUrl: page?.image || '',
        tags: [],
      },
      !page
    )
  }

  const save = async () => {
    if (!draft || isSaving) return
    setIsSaving(true)
    setError(null)
    try {
      const created = await createUrlItem({
        url: draft.url,
        imageUrl: draft.imageUrl || '',
        title: draft.title,
        description: draft.description || '',
        notes: draft.notes || '',
        place: draft.place,
        listType,
        listId,
        archived: false,
      })
      for (const tag of draft.tags) {
        await addTagToItem(created.id, tag.id)
      }
      await onCreated()
      onClose()
    } catch (err) {
      console.error('Error saving item:', err)
      setError("Couldn't save. Try again.")
      setIsSaving(false)
    }
  }

  const noun = listType === 'local' ? 'spot' : 'share'
  const showEmpty =
    mode !== 'url' &&
    !isSearching &&
    resultsFor === trimmed &&
    (mode === 'place' ? places.length === 0 : movies.length === 0)

  const closeButton = (
    <button
      type="button"
      onClick={onClose}
      aria-label="Close"
      className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-ink-faint hover:bg-surface-2 hover:text-ink"
    >
      <X className="size-5" />
    </button>
  )

  const spinner = (
    <div className="size-5 shrink-0 animate-spin rounded-full border-2 border-line border-t-hue" />
  )

  return (
    <SheetDialog label={`Add a ${noun}`} onClose={onClose}>
      {draft ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setDraft(null)
                setError(null)
              }}
              className="-ml-2 flex min-h-[44px] items-center gap-0.5 rounded-full pl-1 pr-3 text-sm font-medium text-ink-soft hover:bg-surface-2 hover:text-ink"
            >
              <ChevronLeft className="size-5" />
              Back
            </button>
            {closeButton}
          </div>

          <div className="overflow-hidden rounded-2xl border border-line-soft bg-paper">
            <div className="relative w-full bg-surface-2" style={{ aspectRatio: '16/9' }}>
              {draft.imageUrl && !imageFailed ? (
                // Arbitrary remote hosts (og:images, posters): a plain img
                // avoids next/image's host allowlist for a throwaway preview
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={draft.imageUrl}
                  alt=""
                  onError={() => setImageFailed(true)}
                  className="absolute inset-0 size-full object-cover"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-ink-faint/50">
                  <ImageIcon className="size-10" />
                </div>
              )}
            </div>
            <div className="space-y-1 p-4">
              <h2 className="font-display text-xl font-semibold text-ink [overflow-wrap:anywhere]">
                {draft.title || 'Untitled'}
              </h2>
              {draft.description && (
                <p className="line-clamp-3 text-sm text-ink-soft [overflow-wrap:anywhere]">
                  {draft.description}
                </p>
              )}
              {draft.place?.rating != null && (
                <p className="flex items-center gap-1 pt-1 text-sm tabular-nums text-ink-faint">
                  <Star className="size-3.5 fill-current" />
                  {draft.place.rating.toFixed(1)}
                  {draft.place.userRatingsTotal != null &&
                    ` (${draft.place.userRatingsTotal.toLocaleString()})`}
                </p>
              )}
            </div>
          </div>

          {showDetails ? (
            <div className="space-y-4">
              <div>
                <label className="field-label" htmlFor="add-title">Title</label>
                <input
                  id="add-title"
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  className="field"
                />
              </div>
              <div>
                <label className="field-label" htmlFor="add-description">Description</label>
                <input
                  id="add-description"
                  type="text"
                  value={draft.description || ''}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  className="field"
                />
              </div>
              <div>
                <label className="field-label" htmlFor="add-image">Image link</label>
                <input
                  id="add-image"
                  type="url"
                  value={draft.imageUrl || ''}
                  onChange={(e) => {
                    setImageFailed(false)
                    setDraft({ ...draft, imageUrl: e.target.value })
                  }}
                  className="field"
                />
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowDetails(true)}
              className="-my-2 self-start text-sm font-medium text-hue hover:underline"
            >
              Edit details
            </button>
          )}

          <div>
            <span className="field-label">Tags</span>
            <TagInput
              existingTags={tags}
              selectedTags={draft.tags}
              onTagSelect={(tag) =>
                setDraft((d) =>
                  d && !d.tags.some((t) => t.id === tag.id) ? { ...d, tags: [...d.tags, tag] } : d
                )
              }
              onTagRemove={(tagId) =>
                setDraft((d) => d && { ...d, tags: d.tags.filter((t) => t.id !== tagId) })
              }
              onCreateTag={onCreateTag}
              listType={listType}
              listId={listId}
            />
          </div>

          <div>
            <label className="field-label" htmlFor="add-notes">Notes</label>
            <textarea
              id="add-notes"
              value={draft.notes || ''}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              className="field"
              rows={2}
              placeholder="Optional"
            />
          </div>

          {/* Pinned to the sheet's bottom edge; the negative margin cancels
              the sheet's own bottom padding so this owns the safe area */}
          <div className="sticky bottom-0 -mx-5 -mb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] space-y-2 border-t border-line-soft bg-surface px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] pt-3 md:-mb-5 md:pb-5">
            {error && <p className="text-sm font-medium text-red-600">{error}</p>}
            <button
              type="button"
              onClick={save}
              disabled={isSaving}
              className="btn-primary w-full disabled:opacity-60"
            >
              {isSaving ? 'Saving…' : `Save ${noun}`}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex min-h-[80dvh] flex-col gap-4 md:min-h-[26rem]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-ink">Add a {noun}</h2>
            {closeButton}
          </div>

          {modes.length > 1 && (
            <div className="flex rounded-full bg-surface-2 p-1" role="group" aria-label="What to add">
              {modes.map((m) => {
                const Icon = MODE_META[m].icon
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => switchMode(m)}
                    aria-pressed={mode === m}
                    className={`flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-colors duration-150 ${
                      mode === m
                        ? 'bg-tint font-semibold text-tint-ink'
                        : 'font-medium text-ink-faint hover:text-ink-soft'
                    }`}
                  >
                    <Icon className="size-4" />
                    {MODE_META[m].label}
                  </button>
                )
              })}
            </div>
          )}

          <form onSubmit={submitUrl} className="flex gap-2">
            <div className="relative flex-1">
              <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint">
                {mode === 'url' ? <Link className="size-5" /> : <Search className="size-5" />}
              </div>
              <input
                // Remount per mode so the keyboard type follows it
                key={mode}
                type="text"
                inputMode={mode === 'url' ? 'url' : 'search'}
                enterKeyHint={mode === 'url' ? 'go' : 'search'}
                autoCapitalize={mode === 'url' ? 'none' : 'words'}
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={meta.placeholder}
                aria-label={meta.placeholder}
                className="field pl-11 pr-11"
                // On open the sheet focuses this; after a mode switch or
                // coming back from the preview it remounts and focuses itself
                data-autofocus
                autoFocus={remounted}
              />
              {isSearching && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">{spinner}</div>
              )}
            </div>
            {mode === 'url' && (
              <button
                type="submit"
                disabled={!trimmed || pendingId === 'url'}
                className="btn-primary shrink-0 disabled:opacity-50"
              >
                {pendingId === 'url' ? (
                  <div className="size-4 animate-spin rounded-full border-2 border-on-hue/60 border-t-on-hue" />
                ) : (
                  'Add'
                )}
              </button>
            )}
          </form>

          {error && <p className="text-sm font-medium text-red-600">{error}</p>}

          {mode === 'place' && places.length > 0 && (
            <ul className="-mx-2">
              {places.map((place) => (
                <li key={place.placeId}>
                  <button
                    type="button"
                    onClick={() => pickPlace(place)}
                    disabled={pendingId !== null}
                    className="flex w-full items-start gap-3 rounded-2xl px-2 py-2.5 text-left transition-colors duration-150 hover:bg-surface-2 active:bg-surface-2"
                  >
                    <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-tint text-tint-ink">
                      <MapPin className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-medium text-ink [overflow-wrap:anywhere]">
                        {place.name}
                      </span>
                      <span className="block text-sm text-ink-faint [overflow-wrap:anywhere]">
                        {place.address}
                      </span>
                    </span>
                    {pendingId === place.placeId && <span className="mt-2">{spinner}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {mode === 'movie' && movies.length > 0 && (
            <ul className="-mx-2">
              {movies.map((movie) => (
                <li key={movie.imdbId}>
                  <button
                    type="button"
                    onClick={() => pickMovie(movie)}
                    disabled={pendingId !== null}
                    className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors duration-150 hover:bg-surface-2 active:bg-surface-2"
                  >
                    {movie.poster ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={movie.poster}
                        alt=""
                        className="h-14 w-10 shrink-0 rounded-md object-cover"
                      />
                    ) : (
                      <span className="flex h-14 w-10 shrink-0 items-center justify-center rounded-md bg-surface-2 text-ink-faint">
                        <Film className="size-4" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-medium text-ink [overflow-wrap:anywhere]">
                        {movie.title}
                      </span>
                      {movie.year && (
                        <span className="block text-sm tabular-nums text-ink-faint">{movie.year}</span>
                      )}
                    </span>
                    {pendingId === movie.imdbId && spinner}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {showEmpty && (
            <p className="px-1 text-sm text-ink-soft">
              Nothing found for &ldquo;{trimmed}&rdquo;.
              {mode === 'place' && ' Try adding the city or neighborhood.'}
            </p>
          )}

          {mode !== 'url' && resultsFor === null && !isSearching && !error && (
            <p className="px-1 text-sm text-ink-faint">
              Results show up as you type.
            </p>
          )}
        </div>
      )}
    </SheetDialog>
  )
}
