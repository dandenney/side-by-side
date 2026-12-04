'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { SheetDialog } from '@/components/ui/sheet-dialog'
import AnimatedStoreSelector from './AnimatedStoreSelector'
import { GroceryItem, Store } from '@/types/grocery'
import type { ArchivedGroceryItem } from '@/services/groceryService'

const MAX_SUGGESTIONS = 12

type AddGrocerySheetProps = {
  /** What's on the list now, so it isn't suggested again */
  items: GroceryItem[]
  /** Everything bought before, newest first: the source of suggestions */
  history: ArchivedGroceryItem[]
  /** Resolves once the item is saved; rejects if it couldn't be */
  onAdd: (name: string, store: Store) => Promise<void>
  onClose: () => void
}

/**
 * Stays open while you add: a grocery run is rarely one thing. Type and hit
 * Add as many times as you like, or tap something you've bought before and
 * it goes on the list under the store you last got it from.
 * Render inside <AnimatePresence>.
 */
export function AddGrocerySheet({ items, history, onAdd, onClose }: AddGrocerySheetProps) {
  const [name, setName] = useState('')
  const [store, setStore] = useState<Store>('Publix')
  const [added, setAdded] = useState<{ name: string; store: Store }[]>([])
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // One entry per thing ever bought, most-bought first (ties: most recent),
  // remembering the store it last came from
  const regulars = useMemo(() => {
    const byName = new Map<string, { name: string; store: Store; count: number; order: number }>()
    history.forEach((item, order) => {
      const key = item.name.trim().toLowerCase()
      if (!key) return
      const seen = byName.get(key)
      if (seen) seen.count++
      else byName.set(key, { name: item.name.trim(), store: item.store, count: 1, order })
    })
    return Array.from(byName.values()).sort((a, b) => b.count - a.count || a.order - b.order)
  }, [history])

  const query = name.trim().toLowerCase()
  const suggestions = useMemo(() => {
    const onList = new Set(items.map((item) => item.name.trim().toLowerCase()))
    return regulars
      .filter((r) => !onList.has(r.name.toLowerCase()))
      .filter((r) => !query || r.name.toLowerCase().includes(query))
      // Names that start with what's typed come before ones that contain it
      // (sort is stable, so most-bought order holds within each group)
      .sort(
        (a, b) =>
          Number(b.name.toLowerCase().startsWith(query)) -
          Number(a.name.toLowerCase().startsWith(query))
      )
      .slice(0, MAX_SUGGESTIONS)
  }, [regulars, items, query])

  const add = async (itemName: string, itemStore: Store) => {
    setError(null)
    try {
      await onAdd(itemName, itemStore)
      setAdded((prev) => [{ name: itemName, store: itemStore }, ...prev])
    } catch {
      setError(`Couldn't add ${itemName}. Try again.`)
    }
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    setName('')
    // Tapping Add takes focus off the field; put it back so the keyboard
    // stays up for the next thing
    inputRef.current?.focus()
    add(trimmed, store)
  }

  return (
    <SheetDialog label="Add groceries" onClose={onClose}>
      {/* Tall on phones so the field sits near the top, clear of the keyboard */}
      <div className="flex min-h-[75dvh] flex-col gap-4 md:min-h-[24rem]">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-ink">Add groceries</h2>
          <button
            type="button"
            onClick={onClose}
            className="-mr-2 flex min-h-[44px] items-center rounded-full px-3 text-sm font-semibold text-hue hover:bg-surface-2"
          >
            Done
          </button>
        </div>

        <form onSubmit={submit} className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="What are we out of?"
            aria-label="Item name"
            enterKeyHint="send"
            autoCapitalize="sentences"
            autoComplete="off"
            className="field flex-1"
            data-autofocus
          />
          <button type="submit" disabled={!name.trim()} className="btn-primary shrink-0 disabled:opacity-50">
            Add
          </button>
        </form>

        <AnimatedStoreSelector className="shrink-0" value={store} onChange={setStore} />

        {error && <p className="text-sm font-medium text-red-600">{error}</p>}

        {suggestions.length > 0 && (
          <section className="space-y-2">
            <h3 className="px-1 text-xs font-bold uppercase tracking-wide text-ink-faint">
              {query ? 'Bought before' : 'Buy again'}
            </h3>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button
                  key={s.name.toLowerCase()}
                  type="button"
                  onClick={() => {
                    setName('')
                    add(s.name, s.store)
                  }}
                  className="flex min-h-[36px] max-w-full items-center gap-1.5 rounded-full border border-line bg-surface py-1 pl-2.5 pr-3 text-sm font-medium text-ink-soft transition-colors duration-150 active:bg-surface-2"
                >
                  <Plus className="size-3.5 shrink-0 text-hue" />
                  <span className="truncate">{s.name}</span>
                  <span className="shrink-0 text-xs font-normal text-ink-faint">{s.store}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {added.length > 0 && (
          <section className="space-y-1" aria-live="polite">
            <h3 className="px-1 text-xs font-bold uppercase tracking-wide text-ink-faint">
              Added
            </h3>
            <ul>
              {added.map((item, i) => (
                <li key={`${item.name}-${added.length - i}`} className="flex items-center gap-2 px-1 py-1.5 text-[15px] text-ink">
                  <Check className="size-4 shrink-0 text-hue" strokeWidth={3} />
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{item.name}</span>
                  <span className="shrink-0 text-xs text-ink-faint">{item.store}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </SheetDialog>
  )
}
