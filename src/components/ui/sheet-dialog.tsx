'use client'

import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { DURATION, EASE } from '@/lib/motion'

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
        animate: { opacity: 1, transition: { duration: DURATION.exit } },
        exit: { opacity: 0, transition: { duration: DURATION.exit } },
      }
    : isWide
      ? {
          initial: { opacity: 0, scale: 0.96 },
          animate: { opacity: 1, scale: 1, transition: { duration: DURATION.enter, ease: EASE.outQuart } },
          exit: { opacity: 0, scale: 0.96, transition: { duration: DURATION.exit, ease: EASE.outQuart } },
        }
      : {
          // Keep the `y` shorthand. A full `transform: 'translateY(…)'` string
          // runs on the GPU in framer-motion 12, but measured on the dev build
          // it flashes back to 100% for one frame as the animation commits
          initial: { y: '100%' },
          animate: { y: 0, transition: { duration: DURATION.sheetIn, ease: EASE.drawer } },
          exit: { y: '100%', transition: { duration: DURATION.sheetOut, ease: EASE.drawer } },
        }

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 md:items-center md:p-4"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: DURATION.enter, ease: EASE.outQuart } }}
      // The backdrop clears as the panel finishes leaving, not before
      exit={{
        opacity: 0,
        transition: {
          duration: !reduce && !isWide ? DURATION.sheetOut : DURATION.exit,
          ease: EASE.outQuart,
        },
      }}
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
