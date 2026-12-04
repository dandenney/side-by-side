import { useEffect } from 'react'

// Overlays nest (an edit sheet over a detail sheet), so the page unlocks only
// when the last one has gone
let locks = 0
let restore: (() => void) | null = null

/** Stops the page behind an overlay from scrolling while `active` */
export function useScrollLock(active = true) {
  useEffect(() => {
    if (!active) return
    if (locks++ === 0) {
      const { documentElement: root, body } = document
      const prev = { overflow: root.style.overflow, paddingRight: body.style.paddingRight }
      // Where scrollbars take up room, hold their space so the page doesn't shift
      const gutter = window.innerWidth - root.clientWidth
      root.style.overflow = 'hidden'
      if (gutter > 0) body.style.paddingRight = `${gutter}px`
      restore = () => {
        root.style.overflow = prev.overflow
        body.style.paddingRight = prev.paddingRight
      }
    }
    return () => {
      if (--locks === 0) {
        restore?.()
        restore = null
      }
    }
  }, [active])
}
