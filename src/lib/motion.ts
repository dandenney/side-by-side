// Shared motion values for framer-motion. The curves mirror the Tailwind
// `ease-out-quart` / `ease-out-expo` / `ease-drawer` tokens in
// tailwind.config.js — change both together. See DESIGN.md "Motion".

export const EASE = {
  /** Default for UI entering/leaving and press feedback */
  outQuart: [0.25, 1, 0.5, 1],
  outExpo: [0.16, 1, 0.3, 1],
  /** iOS-sheet curve: fast start, long settle. Bottom sheets only */
  drawer: [0.32, 0.72, 0, 1],
} as const

/** Seconds */
export const DURATION = {
  press: 0.15,
  enter: 0.2,
  /** Exits are quicker than entrances: the system responding */
  exit: 0.15,
  sheetIn: 0.4,
  sheetOut: 0.3,
} as const

export const SPRING = {
  /** Sliding highlights and small pops: tab bar, segmented controls, row actions */
  snappy: { type: 'spring', stiffness: 500, damping: 38 },
  /** Shared-layout morphs (card -> detail) */
  layout: { type: 'spring', stiffness: 300, damping: 30, mass: 1 },
  /** Rare, earned moments only (rating a recipe). Visible bounce: never on
   *  anything done tens of times a day */
  pop: { type: 'spring', duration: 0.4, bounce: 0.25 },
} as const
