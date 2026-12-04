'use client'

// Dev-only switch between real data and the break-ui fixtures. Plain chrome on
// purpose: it isn't part of the design under test. Renders nothing in
// production (callers also gate on NODE_ENV so the fixtures tree-shake out).
import { DATA_MODES, type DataMode } from './__fixtures__/url-list'

export function readDataMode(): DataMode | null {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return null
  const v = new URLSearchParams(window.location.search).get('data')
  return DATA_MODES.some((m) => m.key === v) ? (v as DataMode) : null
}

export function DevDataToggle({
  mode,
  onChange,
}: {
  mode: DataMode | null
  onChange: (mode: DataMode | null) => void
}) {
  if (process.env.NODE_ENV === 'production') return null

  const select = (next: DataMode | null) => {
    const url = new URL(window.location.href)
    if (next) url.searchParams.set('data', next)
    else url.searchParams.delete('data')
    window.history.replaceState(null, '', url) // a reload keeps the selection
    onChange(next)
  }

  return (
    <div
      role="group"
      aria-label="Dev data"
      style={{ fontFamily: 'system-ui, sans-serif' }}
      className="fixed bottom-[calc(9.5rem+env(safe-area-inset-bottom,0px))] left-1/2 z-[60] flex max-w-[calc(100vw-1rem)] -translate-x-1/2 gap-0.5 overflow-x-auto rounded-full bg-neutral-200 p-0.5 text-[11px] text-neutral-700 shadow md:bottom-6"
    >
      {DATA_MODES.map(({ key, label }) => (
        <button
          key={label}
          type="button"
          onClick={() => select(key)}
          aria-pressed={mode === key}
          className={`min-h-0 min-w-0 whitespace-nowrap rounded-full px-2.5 py-1 ${
            mode === key ? 'bg-white font-semibold text-neutral-900 shadow-sm' : ''
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
