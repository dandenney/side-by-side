# 002 — Make every framer-motion animation respect reduced motion

- **Status**: DONE
- **Commit**: 0c880da
- **Severity**: MEDIUM
- **Category**: Accessibility
- **Estimated scope**: 1 new file, 1 edited file, ~15 lines

## Problem

The global reduced-motion rule in `src/app/globals.css` clamps CSS animation and
transition durations, but framer-motion animates via JS and ignores it. Only some
components call `useReducedMotion()` (`UrlList`, `TabBar`, `AnimatedStoreSelector`,
`ui/star-rating`, `ui/sheet-dialog`, recipe pages). These do not, so their movement
still plays for users who asked the OS to reduce motion:

- `src/components/ShoppingList.tsx:177-181` — list items enter with `y: 20, scale: 0.95`
  and exit with `x: -100`; `:395-397` add-item modal drops in from `y: -20`;
  `:357-359` "Clear checked" pill rises from `y: 16`; `:280` check-off pulse
  `scale: [1, 1.25, 1]`.
- `src/components/UpcomingList.tsx:538-540` — add-event modal scales from `0.95`.
- `src/components/TagInput.tsx:119-121` — tag dropdown rises from `y: 10`.

Reduced motion should mean gentler, not zero: keep opacity fades, drop position and
scale changes.

## Target

One app-wide `MotionConfig` with `reducedMotion="user"`. With that setting,
framer-motion automatically disables transform and layout animations when the OS
reduced-motion preference is on, while opacity and color animations still run. This
covers every current and future `motion.*` component in one place.

```tsx
// src/components/MotionProvider.tsx — target
'use client'

import { MotionConfig } from 'framer-motion'

// framer-motion animates in JS, so the CSS prefers-reduced-motion clamp in
// globals.css doesn't reach it. reducedMotion="user" drops transform and
// layout animation (keeps opacity) when the OS asks for reduced motion.
export default function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}
```

## Repo conventions to follow

- `src/app/layout.tsx` is a server component; client providers are separate files in
  `src/components/` with `'use client'` (exemplar: `AuthProvider` imported from
  `@/contexts/AuthContext`, used inside `<body>`).
- Components using default exports for top-level providers: `TabBar`, `Migration`.

## Steps

1. Create `src/components/MotionProvider.tsx` with exactly the target code above.
2. `src/app/layout.tsx`: add `import MotionProvider from "@/components/MotionProvider"`
   with the other component imports (the file uses double quotes for imports). Wrap
   the existing `<AuthProvider>…</AuthProvider>` element (inside
   `<PageErrorBoundary>`) in `<MotionProvider>…</MotionProvider>`, so `TabBar` and all
   pages are inside it.
3. Leave the existing per-component `useReducedMotion()` branches in place — they are
   compatible (they already produce opacity-only or duration-0 transitions).

## Boundaries

- Do NOT edit `globals.css` or the existing `useReducedMotion` code.
- Do NOT touch `ShoppingList`, `UpcomingList`, `TagInput` — the provider covers them.
- Do NOT add dependencies (`MotionConfig` ships with `framer-motion`, already installed).
- If `layout.tsx` doesn't match (drift since 0c880da), STOP and report.

## Verification

- **Mechanical**: `npx tsc --noEmit -p .` passes; `npx next build` succeeds.
- **Feel check** (`npm run dev`; DevTools → Rendering → "Emulate CSS media feature
  prefers-reduced-motion: reduce"):
  - Groceries: open "Add item" → the modal fades in without dropping from above;
    check an item → no scale pulse, color still changes; "Clear checked" pill fades
    without rising.
  - Upcoming: "Add new event" → fades, no scale.
  - Shares → open an item's edit view, focus the tag input → dropdown fades, no rise.
  - Tab bar: switching tabs moves the highlight instantly (already the case).
  - Turn emulation off → all motion returns exactly as before.
- **Done when**: with reduced motion emulated, no element on any screen changes
  position or scale during an animation, and opacity feedback is still visible.
