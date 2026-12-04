'use client'

import { useId } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { SPRING } from '@/lib/motion'
import { Store } from '@/types/grocery'

interface AnimatedStoreSelectorProps {
  value: Store
  onChange: (value: Store) => void
  className?: string
  storeOptions?: ReadonlyArray<{ readonly value: Store; readonly color: string }>
}

/**
 * Store picker. The active pill slides between stores with a shared layoutId,
 * the same pattern as the TabBar and the Recipes/Golf segmented toggles, so
 * it animates with transforms instead of measuring and animating width.
 */
const AnimatedStoreSelector = ({
  value,
  onChange,
  className,
  storeOptions = [
    { value: 'Publix', color: 'green' },
    { value: 'Costco', color: 'blue' },
    { value: 'Aldi', color: 'orange' },
    { value: 'K&S', color: 'red' }
  ]
}: AnimatedStoreSelectorProps) => {
  const shouldReduceMotion = useReducedMotion()
  // Unique per instance, so two selectors on screen never share a pill
  const pillId = `store-pill-${useId()}`

  return (
    <div
      className={`relative flex justify-between overflow-hidden rounded-full bg-surface-2 p-1 font-medium ${className}`}
    >
      {storeOptions.map((option) => {
        const active = value === option.value
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={active}
            className={`relative flex-1 rounded-full px-3 py-1.5 text-sm transition-colors duration-200 ${
              active ? 'font-semibold text-tint-ink' : 'text-ink-faint hover:text-ink-soft'
            }`}
          >
            {active && (
              <motion.span
                layoutId={pillId}
                transition={shouldReduceMotion ? { duration: 0 } : SPRING.snappy}
                className="absolute inset-0 rounded-full bg-tint"
                aria-hidden
              />
            )}
            <span className="relative">{option.value}</span>
          </button>
        )
      })}
    </div>
  )
}

export default AnimatedStoreSelector
