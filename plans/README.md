# Animation plans

Written by the `improve-animations` audit at commit `0c880da`. Each plan is
self-contained: hand it to any agent, or say `improve-animations execute <plan>`.

| # | Plan | Severity | Status |
| --- | --- | --- | --- |
| 001 | [Stop list cards animating in on every page load](001-no-page-load-list-entrances.md) | HIGH | DONE |
| 002 | [Make every framer-motion animation respect reduced motion](002-global-reduced-motion-for-framer.md) | MEDIUM | DONE |
| 003 | [Replace the wobbly Shares/Local card press with crisp feedback](003-crisp-card-press-feedback.md) | MEDIUM | DONE |
| 004 | [Make the Upcoming detail modal close faster than it opens](004-faster-modal-content-exit.md) | MEDIUM | DONE |

## Execution order

001 → 002 → 003 → 004. None strictly depends on another, but 001, 003 and 004 all
edit `src/components/UrlList.tsx`; running them in sequence (not in parallel) avoids
merge conflicts. 002 is independent and could run at any point.

## Not planned (from the same audit)

- Grocery check-off pulse `scale: [1, 1.25, 1]` keyframes (`ShoppingList.tsx:280`):
  not interruptible and large for a tens-per-trip action. LOW.
- Motion values are hand-typed per file (quart curve ×2, springs 500/38, 500/40,
  400/30, 300/30): consolidate into `src/lib/motion.ts`. LOW.
- Upcoming date picker (`UpcomingList.tsx:674`) appears instantly over an animated
  dialog: add a 200ms fade + `scale 0.97 → 1`. Missed opportunity.
