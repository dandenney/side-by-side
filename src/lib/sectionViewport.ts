import type { Viewport } from 'next'

// Browser chrome / status bar color per section: each matches that section's
// --wash (the page background at the top), light and dark. Hex conversions of
// the oklch values in globals.css — update both together.
const WASH = {
  upcoming: ['#fcf2dd', '#1a140d'],
  groceries: ['#e7f8ea', '#0f1712'],
  local: ['#e5f6fc', '#0d161a'],
  shares: ['#f6effe', '#17131c'],
  recipes: ['#ffefe8', '#1c1310'],
  golf: ['#edf3ff', '#11151d'],
} as const

export type Section = keyof typeof WASH

export function sectionThemeColor(section: Section): Viewport['themeColor'] {
  const [light, dark] = WASH[section]
  return [
    { media: '(prefers-color-scheme: light)', color: light },
    { media: '(prefers-color-scheme: dark)', color: dark },
  ]
}

export function sectionViewport(section: Section): Viewport {
  return { themeColor: sectionThemeColor(section) }
}
