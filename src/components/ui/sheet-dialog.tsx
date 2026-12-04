'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { DURATION, EASE } from '@/lib/motion'
import { useScrollLock } from '@/lib/scroll-lock'

/**
 * Bottom sheet on phones, centered dialog from md up. The sheet rises from
 * and drops back to the bottom edge (spatial consistency); the dialog scales
 * in from 0.96. Render it inside <AnimatePresence> so the exit plays.
 * Reduced motion: opacity only.
 *
 * To focus a field as the sheet opens, mark it `data-autofocus` instead of
 * `autoFocus`. The phone sheet starts translated below the screen, and iOS
 * scrolls the page to reveal whatever takes focus there, which leaves the
 * risen sheet pushed off the top. So the keyboard is raised by a stand-in
 * field that is already on screen, and focus moves to the real one once the
 * sheet has landed.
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
  useScrollLock()
  // Mounted only after a tap, so reading matchMedia here can't mismatch SSR.
  const [isWide] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches
  )

  const rises = !reduce && !isWide
  const panelRef = useRef<HTMLDivElement>(null)
  const standInRef = useRef<HTMLInputElement>(null)

  const focusField = () =>
    panelRef.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus()

  // Runs in the commit that follows the tap, which is what lets iOS show the
  // keyboard for a programmatic focus
  useLayoutEffect(() => {
    if (!panelRef.current?.querySelector('[data-autofocus]')) return
    if (rises) standInRef.current?.focus()
    else focusField()
    // Only as the sheet opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
          duration: rises ? DURATION.sheetOut : DURATION.exit,
          ease: EASE.outQuart,
        },
      }}
    >
      {rises && (
        <input
          ref={standInRef}
          type="text"
          aria-hidden="true"
          tabIndex={-1}
          // 16px keeps iOS from zooming the page on focus
          className="pointer-events-none absolute left-0 top-0 h-px w-px opacity-0 text-base"
        />
      )}
      <motion.div
        ref={panelRef}
        onAnimationComplete={() => {
          // Hand over only if the stand-in still has focus: not on exit, and
          // not if the user has already tapped something else
          if (document.activeElement === standInRef.current) focusField()
        }}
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
