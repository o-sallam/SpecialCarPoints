'use client'

import { useLayoutEffect, useRef } from 'react'
import { animate } from 'framer-motion'
import { EASE_OUT, prefersReducedMotion } from '@/lib/motion'

/*
 * A number that counts from its previous value to the new one (400ms,
 * ease-out) when it changes. The first render shows the value as is, so the
 * server HTML and hydration match. Tabular numerals keep the digits steady.
 * Screen readers should get the final value from nearby live text, so callers
 * mark this aria-hidden when they announce changes.
 */
export default function AnimatedNumber({
  value,
  className = '',
  duration = 0.4,
}: {
  value: number
  className?: string
  duration?: number
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const shown = useRef(value)

  // Layout effect: start from the old number before the browser paints the new one.
  useLayoutEffect(() => {
    const el = ref.current
    const from = shown.current
    if (!el || from === value) return
    if (prefersReducedMotion()) {
      shown.current = value
      el.textContent = String(value)
      return
    }
    el.textContent = String(from)
    const controls = animate(from, value, {
      duration,
      ease: EASE_OUT,
      onUpdate: (v) => {
        const n = Math.round(v)
        shown.current = n
        el.textContent = String(n)
      },
    })
    return () => controls.stop()
  }, [value, duration])

  return (
    <span ref={ref} className={`tnum ${className}`}>
      {value}
    </span>
  )
}
