'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { format } from 'date-fns'
import {
  ArrowLeft,
  Check,
  Navigation,
  Globe,
  MapPin,
  Phone,
  Plus,
  Target,
  Trash2,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import {
  deleteCourse,
  deleteRound,
  getCourse,
  setWantsPlay,
} from '@/lib/supabase/golf'
import {
  ACCESS_TYPE_LABELS,
  COST_BAND_LABELS,
  Course,
  isPlayed,
  scoreDifferential,
} from '@/types/golf'
import { LogRoundModal } from '@/components/LogRoundModal'

/** Best Google Maps link we can make: the exact place, else its pin, else a search */
function mapsUrl(course: Course): string | undefined {
  if (course.placeId) return `https://www.google.com/maps/place/?q=place_id:${course.placeId}`
  if (course.lat != null && course.lng != null)
    return `https://www.google.com/maps/search/?api=1&query=${course.lat},${course.lng}`
  if (course.address)
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(course.address)}`
  return undefined
}

export default function CourseDetailPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const params = useParams<{ id: string }>()

  const [course, setCourse] = useState<Course | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isLogging, setIsLogging] = useState(false)
  // Round whose delete button has been tapped once; a second tap deletes it
  const [armedRoundId, setArmedRoundId] = useState<string | null>(null)

  useEffect(() => {
    if (!loading && !user) router.push('/login')
  }, [user, loading, router])

  const load = () => {
    getCourse(params.id)
      .then(setCourse)
      .catch((error) => console.error('Error loading course:', error))
      .finally(() => setIsLoading(false))
  }

  useEffect(() => {
    if (user && params.id) load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, params.id])

  const toggleWants = async () => {
    if (!course) return
    // Optimistic: the flag is independent of rounds, so nothing else can shift.
    setCourse({ ...course, wantsPlay: !course.wantsPlay })
    try {
      await setWantsPlay(course.id, !course.wantsPlay)
    } catch (error) {
      console.error('Error updating course:', error)
      setCourse(course)
    }
  }

  const removeRound = async (roundId: string) => {
    if (!course) return
    try {
      await deleteRound(roundId)
      load()
    } catch (error) {
      console.error('Error deleting round:', error)
    }
  }

  const removeCourse = async () => {
    if (!course) return
    if (!confirm(`Delete ${course.name} and all of its rounds?`)) return
    try {
      await deleteCourse(course.id)
      router.push('/golf')
    } catch (error) {
      console.error('Error deleting course:', error)
    }
  }

  if (loading || !user) return null

  return (
    <main data-section="golf" className="min-h-dvh bg-wash px-4 pb-32">
      <div className="mx-auto w-full max-w-md space-y-5 pt-5 md:max-w-2xl md:pt-24">
        <Link
          href="/golf"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-ink-soft"
        >
          <ArrowLeft className="size-4" />
          Golf
        </Link>

        {isLoading ? (
          <div className="space-y-3" role="status" aria-label="Loading course">
            <div className="h-10 w-3/5 animate-pulse rounded-full bg-surface-2" />
            <div className="h-4 w-4/5 animate-pulse rounded-full bg-surface-2" />
          </div>
        ) : !course ? (
          <p className="py-16 text-center text-ink-soft">
            That course isn&apos;t here anymore.
          </p>
        ) : (
          <>
            {course.imageUrl && (
              <div
                className="relative overflow-hidden rounded-3xl bg-tint shadow-soft"
                style={{ aspectRatio: '16/9' }}
              >
                <Image
                  src={course.imageUrl}
                  alt=""
                  fill
                  priority
                  className="object-cover"
                  sizes="(max-width: 768px) 100vw, 42rem"
                />
              </div>
            )}

            <header className="space-y-2">
              <h1 className="font-display text-[2.5rem] font-bold leading-none tracking-tight text-hue-deep">
                {course.name}
                <span className="text-hue-strong">.</span>
              </h1>

              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-soft">
                <span>{ACCESS_TYPE_LABELS[course.accessType]}</span>
                {course.costBand && (
                  <>
                    <span aria-hidden>·</span>
                    <span title={COST_BAND_LABELS[course.costBand]}>
                      {course.costBand}
                    </span>
                  </>
                )}
                <span aria-hidden>·</span>
                <span>
                  {course.holes} holes
                  {course.par ? `, par ${course.par}` : ''}
                </span>
              </p>

              {course.address && (
                <p className="flex items-start gap-2 text-sm text-ink-soft">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-hue" />
                  {course.address}
                </p>
              )}

              {/* Go, call, or read more: same row as a Local spot */}
              {(mapsUrl(course) || course.phoneNumber || course.website) && (
                <div className="flex gap-2 pt-2">
                  {mapsUrl(course) && (
                    <a
                      href={mapsUrl(course)}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-quiet flex-1 px-3 text-sm"
                    >
                      <Navigation className="size-4" />
                      Maps
                    </a>
                  )}
                  {course.phoneNumber && (
                    <a
                      href={`tel:${course.phoneNumber.replace(/[^\d+]/g, '')}`}
                      className="btn-quiet flex-1 px-3 text-sm"
                    >
                      <Phone className="size-4" />
                      Call
                    </a>
                  )}
                  {course.website && (
                    <a
                      href={course.website}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-quiet flex-1 px-3 text-sm"
                    >
                      <Globe className="size-4" />
                      Website
                    </a>
                  )}
                </div>
              )}
            </header>

            {course.notes && (
              <p className="card p-4 text-[15px] leading-relaxed text-ink-soft">
                {course.notes}
              </p>
            )}

            {/* Want to Play is independent of Played — a course you've played can
                still be on the wishlist, which is the whole point of the flag. */}
            <button
              onClick={toggleWants}
              aria-pressed={course.wantsPlay}
              className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm transition-colors duration-150 ${
                course.wantsPlay
                  ? 'bg-tint font-semibold text-tint-ink'
                  : 'border border-line bg-surface font-medium text-ink-soft'
              }`}
            >
              {/* A state you can flip, not the page's main action: that's
                  logging a round */}
              {course.wantsPlay ? <Check className="size-4" strokeWidth={2.5} /> : <Target className="size-4" />}
              {course.wantsPlay ? 'On our to-play list' : 'Add to our to-play list'}
            </button>

            <section className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold text-ink">
                  Rounds
                </h2>
                <button
                  onClick={() => setIsLogging(true)}
                  className="btn-primary min-h-[40px] px-4 py-2 text-sm"
                >
                  <Plus className="size-4" />
                  Log a round
                </button>
              </div>

              {!isPlayed(course) ? (
                <p className="card p-4 text-sm text-ink-soft">
                  Never played. Log a round when you do — good day or bad.
                </p>
              ) : (
                <ul className="space-y-3">
                  {course.rounds.map((round) => {
                    const differential = scoreDifferential(course, round)
                    return (
                      <li key={round.id} className="card p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <p className="text-[15px] font-semibold text-ink">
                              {format(round.playedOn, 'MMM d, yyyy')}
                            </p>
                            <p className="text-sm text-ink-soft">
                              {round.score != null ? (
                                <>
                                  {round.score}
                                  {differential && ` (${differential})`}
                                </>
                              ) : (
                                'No score'
                              )}
                              {round.holesPlayed !== course.holes &&
                                ` · ${round.holesPlayed} holes`}
                            </p>
                            {round.notes && (
                              <p className="text-sm leading-relaxed text-ink-soft">
                                {round.notes}
                              </p>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            {round.rating === 'up' && (
                              <ThumbsUp
                                className="size-4 text-emerald-500"
                                aria-label="Thumbs up"
                              />
                            )}
                            {round.rating === 'down' && (
                              <ThumbsDown
                                className="size-4 text-rose-500"
                                aria-label="Thumbs down"
                              />
                            )}
                            <button
                              onClick={() => {
                                if (armedRoundId === round.id) {
                                  setArmedRoundId(null)
                                  removeRound(round.id)
                                } else setArmedRoundId(round.id)
                              }}
                              onBlur={() => setArmedRoundId(null)}
                              aria-label={armedRoundId === round.id ? 'Tap again to delete round' : 'Delete round'}
                              className={`flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full text-sm font-medium transition-colors duration-150 ${
                                armedRoundId === round.id
                                  ? 'bg-rose-600 px-3 text-white'
                                  : 'text-ink-faint hover:text-rose-500'
                              }`}
                            >
                              <Trash2 className="size-4" />
                              {armedRoundId === round.id && 'Delete?'}
                            </button>
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>

            <button
              onClick={removeCourse}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-ink-faint hover:text-rose-500"
            >
              <Trash2 className="size-4" />
              Delete course
            </button>

            <AnimatePresence>
              {isLogging && (
                <LogRoundModal
                  course={course}
                  onClose={() => setIsLogging(false)}
                  onLogged={load}
                />
              )}
            </AnimatePresence>
          </>
        )}
      </div>
    </main>
  )
}
