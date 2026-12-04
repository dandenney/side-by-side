'use client'

import { MotionConfig } from 'framer-motion'

// framer-motion animates in JS, so the CSS prefers-reduced-motion clamp in
// globals.css doesn't reach it. reducedMotion="user" drops transform and
// layout animation (keeps opacity) when the OS asks for reduced motion.
export default function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}
