# 003 — Replace the wobbly Shares/Local card press with crisp feedback

- **Status**: TODO
- **Commit**: 0c880da
- **Severity**: MEDIUM
- **Category**: Cohesion / physicality (press feedback)
- **Estimated scope**: 1 file, ~6 lines

## Problem

Tapping a Shares/Local card runs an underdamped spring (stiffness 400, damping 17 →
damping ratio ≈ 0.43), so the card overshoots and wobbles on every press. Every other
spring in the app is tight (`TabBar` 500/38, `AnimatedStoreSelector` 500/40), and
press feedback should be a quick, subtle response, not a bounce. Cards are tapped
several times a day.

```tsx
// src/components/UrlList.tsx:132-139 — current (inside itemVariants)
tap: shouldReduceMotion ? {} : {
  scale: 0.96,
  transition: {
    type: "spring",
    stiffness: 400,
    damping: 17
  }
}
```

## Target

Press feedback per the standard: scale `0.97`, a 150ms tween on the project's
`ease-out-quart` curve `cubic-bezier(0.25, 1, 0.5, 1)` (the Tailwind token
`ease-out-quart` in `tailwind.config.js`).

```tsx
// target
tap: shouldReduceMotion ? {} : {
  scale: 0.97,
  transition: { duration: 0.15, ease: [0.25, 1, 0.5, 1] },
},
```

## Repo conventions to follow

- Exemplar of the same curve in framer form: `src/components/ui/sheet-dialog.tsx`
  (`const EASE_OUT_QUART = [0.25, 1, 0.5, 1] as const`).
- CSS-side equivalent already used on recipe/course cards:
  `active:scale-[0.98] … duration-150 ease-out-quart` (`src/components/RecipeCard.tsx:10`).

## Steps

1. `src/components/UrlList.tsx` ~line 132: replace the `tap` entry of `itemVariants`
   with the target code above. Keep the `shouldReduceMotion ? {} :` guard.

## Boundaries

- Do NOT change `initial`/`animate`/`exit` variants or `layoutTransition`.
- Do NOT touch any other file.
- If the code doesn't match (drift since 0c880da), STOP and report.

## Verification

- **Mechanical**: `npx tsc --noEmit -p .` passes.
- **Feel check** (`npm run dev`, `/shares`; ideally on a real phone, since press feel
  is a touch thing):
  - Press and hold a card: it settles to slightly smaller with no overshoot or wobble.
  - Release: it returns without bouncing past full size.
  - DevTools Animations panel at 10%: the scale goes 1 → 0.97 smoothly, no
    oscillation.
  - Quick taps still open the card's detail view (the morph is unaffected).
- **Done when**: no overshoot on press or release; the press feels like the Recipe
  cards' press.
