'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { DURATION, EASE, SPRING } from '@/lib/motion'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  ThumbsUp,
  ThumbsDown,
  ExternalLink,
  Check,
  Trash2,
  Pencil,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import {
  getRecipe,
  markRecipeTried,
  updateRecipe,
  deleteRecipe,
} from '@/lib/supabase/recipes'
import { Recipe, RecipeRating } from '@/types/recipe'
import { RecipeImage } from '@/components/RecipeImage'
import { linkHost } from '@/lib/url-item-title'

export default function RecipeDetailPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const id = params.id

  const [recipe, setRecipe] = useState<Recipe | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [notesDraft, setNotesDraft] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!loading && !user) router.push('/login')
  }, [user, loading, router])

  useEffect(() => {
    if (!user) return
    getRecipe(id)
      .then((r) => {
        setRecipe(r)
        setNotesDraft(r?.notes ?? '')
      })
      .catch((error) => console.error('Error loading recipe:', error))
      .finally(() => setIsLoading(false))
  }, [user, id])

  const handleMarkTried = async (rating: RecipeRating) => {
    if (!recipe) return
    setSaving(true)
    try {
      setRecipe(await markRecipeTried(recipe.id, rating))
    } catch (error) {
      console.error('Error marking recipe tried:', error)
    } finally {
      setSaving(false)
    }
  }

  const handleSaveNotes = async () => {
    if (!recipe || notesDraft === (recipe.notes ?? '')) return
    setSaving(true)
    try {
      setRecipe(await updateRecipe(recipe.id, { notes: notesDraft }))
    } catch (error) {
      console.error('Error saving notes:', error)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!recipe) return
    if (!confirm('Delete this recipe? This cannot be undone.')) return
    try {
      await deleteRecipe(recipe.id)
      router.push('/recipes')
    } catch (error) {
      console.error('Error deleting recipe:', error)
    }
  }

  if (loading || !user) return null

  if (isLoading) {
    return (
      // Same shell as the loaded page (header row, 4:3 photo card, title
      // block) so the recipe fills in place instead of replacing a blank page
      <main data-section="recipes" className="min-h-dvh bg-wash pb-32">
        <div
          className="mx-auto max-w-md space-y-5 p-4 md:max-w-2xl md:pt-24 lg:max-w-4xl"
          role="status"
          aria-live="polite"
          aria-label="Loading recipe"
        >
          <div className="flex items-center justify-between">
            <BackLink />
          </div>
          <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
            <div className="card animate-pulse overflow-hidden">
              <div className="aspect-square bg-surface-2 sm:aspect-[4/3]" />
              <div className="space-y-4 p-4">
                <div className="flex h-8 items-center">
                  <div className="h-6 w-3/4 rounded-full bg-surface-2" />
                </div>
                <div className="flex h-5 items-center">
                  <div className="h-3.5 w-24 rounded-full bg-surface-2" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    )
  }

  if (!recipe) {
    return (
      <main data-section="recipes" className="min-h-dvh bg-wash p-4">
        <BackLink />
        <p className="py-12 text-center text-sm text-ink-faint">
          Recipe not found.
        </p>
      </main>
    )
  }

  return (
    <main data-section="recipes" className="min-h-dvh bg-wash pb-32">
      <div className="mx-auto max-w-md space-y-5 p-4 md:max-w-2xl md:pt-24 lg:max-w-4xl">
        <div className="flex items-center justify-between">
          <BackLink />
          <Link
            href={`/recipes/${recipe.id}/edit`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-hue hover:underline"
          >
            <Pencil className="size-4" />
            Edit
          </Link>
        </div>

        <div className="space-y-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0">
        <div className="space-y-5 lg:sticky lg:top-24">
        <div className="card overflow-hidden">
          <RecipeImage
            src={recipe.imageUrl}
            alt={recipe.title}
            className="aspect-square sm:aspect-[4/3]"
          />

          <div className="space-y-4 p-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-ink">
                {recipe.title}
              </h1>
              {recipe.servings && (
                <p className="mt-1 text-sm text-ink-soft">
                  {/^\d+$/.test(recipe.servings.trim())
                    ? `Serves ${recipe.servings.trim()}`
                    : recipe.servings}
                </p>
              )}
            </div>

            {recipe.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {recipe.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-tint px-2.5 py-0.5 text-xs font-medium text-tint-ink"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {recipe.sourceUrl && (
              <a
                href={recipe.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-quiet w-full text-sm"
              >
                <ExternalLink className="size-4 shrink-0" />
                <span className="truncate">Open on {linkHost(recipe.sourceUrl) ?? 'the web'}</span>
              </a>
            )}
          </div>
        </div>

        {/* Stage / rating action area */}
        <StageAction recipe={recipe} saving={saving} onMarkTried={handleMarkTried} />
        </div>

        <div className="space-y-5">
        {/* Ingredients */}
        {recipe.ingredients.length > 0 && (
          <Section title="Ingredients">
            <IngredientChecklist key={recipe.id} lines={recipe.ingredients} />
          </Section>
        )}

        {/* Instructions */}
        {recipe.instructions.length > 0 && (
          <Section title="Instructions">
            <ol className="space-y-3">
              {recipe.instructions.map((step, i) => (
                <li key={i} className="flex gap-3 text-[15px] text-ink">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-tint text-xs font-bold text-tint-ink">
                    {i + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          </Section>
        )}

        {/* Notes */}
        <Section title="Notes">
          <textarea
            value={notesDraft}
            onChange={(e) => setNotesDraft(e.target.value)}
            onBlur={handleSaveNotes}
            placeholder="Add a note…"
            rows={3}
            className="field resize-y"
          />
        </Section>

        <button
          onClick={handleDelete}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-rose-600 hover:underline"
        >
          <Trash2 className="size-4" />
          Delete recipe
        </button>
        </div>
        </div>
      </div>
    </main>
  )
}

function BackLink() {
  return (
    <Link
      href="/recipes"
      className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-hue hover:underline"
    >
      <ArrowLeft className="size-4" />
      All recipes
    </Link>
  )
}

/**
 * Tap an ingredient to tick it off while shopping the pantry or cooking.
 * Ticks live only for this visit: nothing is saved.
 */
function IngredientChecklist({ lines }: { lines: string[] }) {
  const [done, setDone] = useState<ReadonlySet<number>>(new Set())
  const toggle = (i: number) =>
    setDone((prev) => {
      const next = new Set(prev)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })

  return (
    <ul className="-mx-2">
      {lines.map((line, i) => {
        const checked = done.has(i)
        return (
          <li key={i}>
            <button
              type="button"
              role="checkbox"
              aria-checked={checked}
              onClick={() => toggle(i)}
              className="flex min-h-[40px] w-full select-text items-start gap-3 rounded-xl px-2 py-2 text-left text-[15px] transition-colors duration-150 active:bg-surface-2"
            >
              <span
                className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors duration-150 ${
                  checked ? 'border-transparent bg-hue-strong text-on-hue' : 'border-line'
                }`}
              >
                {checked && <Check className="size-3.5" strokeWidth={3} />}
              </span>
              <span className={checked ? 'text-ink-faint line-through' : 'text-ink'}>{line}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function Section({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="card p-4">
      <h2 className="mb-3 text-xs font-bold uppercase tracking-wide text-hue">
        {title}
      </h2>
      {children}
    </section>
  )
}

function StageAction({
  recipe,
  saving,
  onMarkTried,
}: {
  recipe: Recipe
  saving: boolean
  onMarkTried: (rating: RecipeRating) => void
}) {
  const reduce = useReducedMotion()
  const tried = recipe.status === 'tried'
  const up = recipe.rating === 'up'
  const fade = { duration: reduce ? DURATION.exit : DURATION.enter, ease: EASE.outQuart }
  // The outgoing block is taller than the card it leaves behind, so it exits
  // quickly with a slight blur to read as one change instead of a clipped
  // double exposure
  const leave = reduce
    ? { opacity: 0, transition: { duration: DURATION.exit } }
    : { opacity: 0, filter: 'blur(2px)', transition: { duration: DURATION.exit, ease: EASE.outQuart } }

  // The card stays put; its contents crossfade from "rate it" to the result.
  // Rating a recipe happens once per recipe, so the badge earns a small pop.
  return (
    <div className="card relative overflow-hidden p-4">
      <AnimatePresence mode="popLayout" initial={false}>
        {tried ? (
          <motion.div
            key="tried"
            className="flex items-center justify-center gap-2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: fade }}
            exit={{ opacity: 0, transition: fade }}
          >
            <motion.span
              className={`flex size-8 items-center justify-center rounded-full text-white ${
                up ? 'bg-emerald-600' : 'bg-rose-600'
              }`}
              initial={reduce ? false : { scale: 0.8 }}
              animate={{ scale: 1 }}
              transition={SPRING.pop}
            >
              {up ? <ThumbsUp className="size-4" /> : <ThumbsDown className="size-4" />}
            </motion.span>
            <span className="text-sm text-ink-soft">
              Tried
              {recipe.triedAt
                ? ` · ${recipe.triedAt.toLocaleDateString()}`
                : ''}
            </span>
          </motion.div>
        ) : (
          <motion.div
            key="rate"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: fade }}
            exit={leave}
          >
            <p className="mb-3 text-center text-sm font-medium text-ink-soft">
              Made it? Rate it and it moves to Tried.
            </p>
            <div className="flex gap-3">
              <button
                disabled={saving}
                onClick={() => onMarkTried('up')}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-emerald-600 py-2.5 text-sm font-semibold text-white transition-[transform,background-color] duration-150 ease-out-quart hover:bg-emerald-700 active:scale-[0.97] disabled:opacity-50"
              >
                <ThumbsUp className="size-4" />
                Thumbs up
              </button>
              <button
                disabled={saving}
                onClick={() => onMarkTried('down')}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-rose-600 py-2.5 text-sm font-semibold text-white transition-[transform,background-color] duration-150 ease-out-quart hover:bg-rose-700 active:scale-[0.97] disabled:opacity-50"
              >
                <ThumbsDown className="size-4" />
                Thumbs down
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
