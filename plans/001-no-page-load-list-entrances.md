# 001 — Stop list cards animating in on every page load

- **Status**: DONE
- **Commit**: 0c880da
- **Severity**: HIGH
- **Category**: Purpose & frequency
- **Estimated scope**: 3 files, ~10 lines

## Problem

Every card on the three most-visited screens slides up and scales in each time the
page loads. Upcoming is the home screen and Groceries is opened repeatedly in the
store, so this plays many times a day. `DESIGN.md` (section "Motion") says explicitly:
"No page-load choreography."

Add/remove animations on these lists are good and must stay. Only the entrance of
items that are already there when the list first renders must go.

```tsx
// src/components/UpcomingList.tsx:330-336 — current
items.map((item) => (
  <motion.div
    key={item.id}
    role="listitem"
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    className="card cursor-pointer overflow-hidden transition-shadow duration-150 hover:shadow-pop"
    onClick={() => handleCardClick(item)}
  >
```

```tsx
// src/components/ShoppingList.tsx:224 — current (inside the `loading ? skeleton : list` branch)
<AnimatePresence mode="popLayout">
  {groupedItems[store].map(item => (
    <motion.div key={item.id} variants={itemVariants} initial="initial" animate="animate" exit="exit" layout ...>
```

```tsx
// src/components/UrlList.tsx:781-782 — current
<section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
  <AnimatePresence mode="popLayout">
    {visibleItems.map(item => (
```

`UrlList` has an extra wrinkle: the `<section>` with its `AnimatePresence` renders
while the first fetch is still in flight (`isFetching` is true, `visibleItems` is
empty, a skeleton grid shows above it). When the items arrive they are *new children*
of an already-mounted `AnimatePresence`, so `initial={false}` alone would NOT stop
them animating. The section must mount only once the first fetch has finished.

## Target

- Upcoming: cards render in place with no entrance animation. (Upcoming has no
  add/remove list animation to preserve — new events appear after a refetch.)
- Groceries and Shares/Local: `AnimatePresence initial={false}` so items present on
  first render appear instantly; items added or removed later still animate with
  their existing variants.
- Shares/Local: the card grid `<section>` mounts only when `isFetching` is false.

## Repo conventions to follow

- `src/app/recipes/[id]/page.tsx` (`StageAction`) already uses
  `<AnimatePresence mode="popLayout" initial={false}>` — imitate that prop order.
- Keep `motion.div` for Upcoming cards (other code may rely on it); just remove the
  `initial`/`animate` props.

## Steps

1. `src/components/UpcomingList.tsx` ~line 333: delete the two lines
   `initial={{ opacity: 0, y: 20 }}` and `animate={{ opacity: 1, y: 0 }}` from the
   card `motion.div` inside `items.map(...)`. Change nothing else on that element.
2. `src/components/ShoppingList.tsx` ~line 224: change
   `<AnimatePresence mode="popLayout">` to
   `<AnimatePresence mode="popLayout" initial={false}>`. Only this one (the per-store
   item list). Leave the other `AnimatePresence` elements in the file alone.
3. `src/components/UrlList.tsx` ~line 781: wrap the card grid so it mounts after the
   first fetch, and add `initial={false}`:
   ```tsx
   {!isFetching && (
     <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
       <AnimatePresence mode="popLayout" initial={false}>
         {visibleItems.map(item => (
           ...unchanged...
         ))}
       </AnimatePresence>
     </section>
   )}
   ```
   `isFetching` already exists in this component (declared near the top, set false in
   `loadData`'s `finally`). Do not change how it is set.

## Boundaries

- Do NOT touch `itemVariants`, `layoutTransition`, `whileTap`, or any modal code.
- Do NOT change the skeleton grids.
- Do NOT add dependencies.
- If the code at these lines doesn't match the excerpts (drift since 0c880da), STOP
  and report instead of improvising.

## Verification

- **Mechanical**: `npx tsc --noEmit -p .` passes; `npx jest` passes (154 tests at
  time of writing).
- **Feel check** (`npm run dev`, signed in):
  - Load `/`, `/groceries`, `/shares`, `/local`: cards appear in place, no slide-up or
    scale-in. In DevTools → Animations panel at 10% playback, no animations are
    recorded on load for the cards.
  - Groceries: add an item → it still animates in; check items and tap "Clear
    checked" → removed items still animate out.
  - Shares: add an item → the card still animates in; click a card → the
    card-to-detail morph still works.
  - Shares with the dev toggle (`/shares?data=one`, then switch to "Worst case"):
    switching fixtures may animate the new cards in (they're new children) — that is
    acceptable; a fresh page load must not.
- **Done when**: no card entrance on any page load at either width; add/remove
  animations unchanged.
