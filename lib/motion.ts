/*
 * lib/motion.ts
 * Shared motion tokens (JS side). The CSS side lives in app/globals.css as
 * --ease-standard / --ease-out / --ease-emphasized and --dur-fast/base/slow.
 * Curves follow Flutter's: fastOutSlowIn, easeOutCubic and an emphasized
 * decelerate.
 */

type Bezier = [number, number, number, number]
export const EASE_STANDARD: Bezier = [0.4, 0, 0.2, 1] // Flutter fastOutSlowIn
export const EASE_OUT: Bezier = [0.33, 1, 0.68, 1] // Flutter easeOutCubic
export const EASE_EMPHASIZED: Bezier = [0.05, 0.7, 0.1, 1]

/** Seconds, for Motion transitions. */
export const DUR = { fast: 0.15, base: 0.25, slow: 0.35 } as const
/** The same curves as CSS strings, for the Web Animations API. */
export const CSS_EASE = {
  standard: 'cubic-bezier(0.4, 0, 0.2, 1)',
  out: 'cubic-bezier(0.33, 1, 0.68, 1)',
  emphasized: 'cubic-bezier(0.05, 0.7, 0.1, 1)',
} as const

export const SPRING_SNAPPY = { type: 'spring', stiffness: 500, damping: 38 } as const
export const SPRING_SMOOTH = { type: 'spring', stiffness: 300, damping: 30 } as const

/** Per-item delay for list entrances, capped so long lists never wait. */
export const STAGGER_STEP = 0.03
export const STAGGER_MAX_ITEMS = 8
export function staggerDelay(index: number): number {
  return index < STAGGER_MAX_ITEMS ? index * STAGGER_STEP : 0
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** A light tap of haptic feedback where the browser supports it (Android). */
export function haptic(ms = 8): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(ms)
  } catch {
    // unsupported or blocked: no feedback, no error
  }
}

/**
 * Rubber-band distance for an overscroll drag: the further you pull, the more
 * it resists, approaching `max`. (iOS / Flutter BouncingScrollPhysics feel.)
 */
export function rubberBand(drag: number, max = 120): number {
  if (drag <= 0) return 0
  return (1 - 1 / ((drag * 0.55) / max + 1)) * max
}

/** iOS and iPadOS already rubber-band natively; never add a second bounce there. */
export function isAppleTouch(): boolean {
  if (typeof navigator === 'undefined') return false
  return /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}
