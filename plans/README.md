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

## Follow-ups (from the same audit) — DONE

Implemented directly, without separate plans:

- Grocery check-off pulse: `CheckCircle` in `src/components/ShoppingList.tsx` pulses
  to 1.12 and springs back as two retargetable animations, replacing the fixed
  `[1, 1.25, 1]` keyframes.
- Motion tokens: `src/lib/motion.ts` (`EASE`, `DURATION`, `SPRING`) replaces the
  hand-typed curves and springs; 500/40 and 400/30 merged into `SPRING.snappy`
  (500/38). Tailwind gained a matching `ease-drawer`.
- Upcoming date picker (`UpcomingList.tsx`): fades in with `scale 0.97 → 1` over
  200ms, exits in 150ms.
