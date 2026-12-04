# 004 — Make the Upcoming detail modal close faster than it opens

- **Status**: TODO
- **Commit**: 0c880da
- **Severity**: MEDIUM
- **Category**: Easing & duration
- **Estimated scope**: 2 files, ~8 lines

## Problem

The Upcoming event detail modal fades its content in over 200ms but out over 400ms.
Closing is the system responding to the user, so it should be faster than opening,
not twice as slow. The 400ms tail makes dismissing feel laggy.

```tsx
// src/components/UpcomingList.tsx:51-55 — current (module scope)
const modalContentVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.4 } },
}
```

Used at `src/components/UpcomingList.tsx:404-407` on the modal panel (which also
carries `layoutId={`card-${selectedItem.id}`}`, but the list cards have no matching
`layoutId`, so there is no card morph to synchronize with).

Two related cleanups in `src/components/UrlList.tsx`:

- `:142-146` declares an identical `modalContentVariants` (with `shouldReduceMotion`
  branches) that is **never used** — dead code.
- `:889` the detail modal panel uses an inline `height: '90vh'`. On phones, `vh` is the
  viewport with the browser bar *collapsed*, so the panel overflows the visible area
  while the bar is showing. The rest of the app was moved to `dvh`.

## Target

```tsx
// UpcomingList.tsx — target
const EASE_OUT_QUART = [0.25, 1, 0.5, 1] as const

const modalContentVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.2, ease: EASE_OUT_QUART } },
  exit: { opacity: 0, transition: { duration: 0.15, ease: EASE_OUT_QUART } },
}
```

The backdrop `motion.div` wrapping it (~line 396-399, `initial/animate/exit` opacity
with no transition) should exit at the same speed so the panel never lingers over a
cleared backdrop or vice versa: add
`transition={{ duration: 0.15, ease: EASE_OUT_QUART }}`.

## Repo conventions to follow

- Same curve constant pattern as `src/components/ui/sheet-dialog.tsx`
  (`const EASE_OUT_QUART = [0.25, 1, 0.5, 1] as const`) and
  `src/app/recipes/[id]/page.tsx`.

## Steps

1. `src/components/UpcomingList.tsx`: above `modalContentVariants` (~line 51), add
   `const EASE_OUT_QUART = [0.25, 1, 0.5, 1] as const`, then replace the variants
   object with the target.
2. `src/components/UpcomingList.tsx` ~line 396: on the **Event Detail Modal** backdrop
   `motion.div` (the one with `onClick={handleCloseModal}` directly inside the
   `{selectedItem && (` block), add
   `transition={{ duration: 0.15, ease: EASE_OUT_QUART }}`. Do not touch the
   add-event modal's backdrop further down (~line 531).
3. `src/components/UrlList.tsx` ~lines 142-146: delete the unused
   `modalContentVariants` declaration entirely. Confirm first with
   `grep -n modalContentVariants src/components/UrlList.tsx` that the declaration is
   the only match; if it is used anywhere, STOP and report.
4. `src/components/UrlList.tsx` ~line 889: in the detail modal panel's `style` prop,
   change `height: '90vh'` to `height: '90dvh'`. Change nothing else in that object.

## Boundaries

- Do NOT change `layoutTransition`, the `layoutId`s, or the add-item/add-event modals.
- Do NOT touch any other file.
- If the code doesn't match the excerpts (drift since 0c880da), STOP and report.

## Verification

- **Mechanical**: `npx tsc --noEmit -p .` passes; `npx jest` passes.
- **Feel check** (`npm run dev`):
  - `/` → open an event → close it (✕ or tap backdrop): it's gone almost
    immediately, noticeably quicker than it appeared. DevTools Animations at 10%:
    exit ≈ 150ms, enter ≈ 200ms, panel and backdrop finish together.
  - Rapid open/close/open: no stuck half-transparent panel.
  - `/shares` on a phone or 390px-wide responsive view with the browser bar visible:
    the detail modal fits within the visible screen.
- **Done when**: Upcoming detail exits in 150ms, the dead variant is gone, and the
  Shares/Local detail modal uses `90dvh`.
