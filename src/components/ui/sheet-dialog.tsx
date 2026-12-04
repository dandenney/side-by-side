'use client'

import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

// iOS-sheet curve: fast start, long settle. Matches the `ease-drawer` token.
const EASE_DRAWER = [0.32, 0.72, 0, 1] as const
const EASE_OUT_QUART = [0.25, 1, 0.5, 1] as const

/**
 * Bottom sheet on phones, centered dialog from md up. The sheet rises from
 * and drops back to the bottom edge (spatial consistency); the dialog scales
 * in from 0.96. Render it inside <AnimatePresence> so the exit plays.
 * Reduced motion: opacity only.
 */
export function SheetDialog({
  label,
  onClose,
  children,
}: {
  label: string
  onClose: () => void
  children: React.ReactNode
}) {
  const reduce = useReducedMotion()
  // Mounted only after a tap, so reading matchMedia here can't mismatch SSR.
  const [isWide] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches
  )

  const panel = reduce
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1, transition: { duration: 0.15 } },
        exit: { opacity: 0, transition: { duration: 0.15 } },
      }
    : isWide
      ? {
          initial: { opacity: 0, scale: 0.96 },
          animate: { opacity: 1, scale: 1, transition: { duration: 0.2, ease: EASE_OUT_QUART } },
          exit: { opacity: 0, scale: 0.96, transition: { duration: 0.15, ease: EASE_OUT_QUART } },
        }
      : {
          initial: { y: '100%' },
          animate: { y: 0, transition: { duration: 0.4, ease: EASE_DRAWER } },
          exit: { y: '100%', transition: { duration: 0.3, ease: EASE_DRAWER } },
        }

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 md:items-center md:p-4"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.2, ease: EASE_OUT_QUART } }}
      exit={{ opacity: 0, transition: { duration: 0.2, ease: EASE_OUT_QUART } }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-pop md:rounded-3xl md:pb-5"
        onClick={(e) => e.stopPropagation()}
        {...panel}
      >
        {children}
      </motion.div>
    </motion.div>
  )
}
