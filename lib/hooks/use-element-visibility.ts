'use client'

import { useEffect, useState } from 'react'

interface Options {
  /** IntersectionObserver rootMargin — shrink/grow the viewport rect. */
  rootMargin?: string
  /** minimum intersectionRatio that counts as "visible". */
  minRatio?: number
  /** value used on the server, before the first callback, and when no element matches. */
  initial?: boolean
}

/**
 * SSR-safe "is any element matching `selector` visible in the viewport?".
 *
 * Selector-based (not ref-based) on purpose: the observed elements live in
 * different React trees — the navbar CTA is rendered by the shared public
 * layout, the footer too — so refs cannot reach them from the home page.
 * Targets are tagged with `data-store-cta="…"` attributes.
 *
 * All matches are observed and ORed together, so several inline CTAs can share
 * one selector. `resubscribeKey` re-runs the subscription when the set of
 * matching elements can have changed (conditionally rendered CTAs).
 */
export function useElementVisibility(
  selector: string,
  options: Options = {},
  resubscribeKey?: string | number | boolean,
): boolean {
  const { rootMargin = '0px', minRatio = 0, initial = false } = options
  const [visible, setVisible] = useState(initial)

  useEffect(() => {
    const targets = Array.from(document.querySelectorAll(selector))
    if (targets.length === 0) {
      setVisible(initial)
      return
    }

    // Track each target separately so "any visible" survives multiple matches.
    const shown = new Set<Element>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= minRatio) {
            shown.add(entry.target)
          } else {
            shown.delete(entry.target)
          }
        }
        setVisible(shown.size > 0)
      },
      { rootMargin, threshold: minRatio > 0 ? [0, minRatio, 1] : [0, 1] },
    )

    targets.forEach((el) => observer.observe(el))
    return () => observer.disconnect() // StrictMode-safe: full teardown per run
  }, [selector, rootMargin, minRatio, initial, resubscribeKey])

  return visible
}
