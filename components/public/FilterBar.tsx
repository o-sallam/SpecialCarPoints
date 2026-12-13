'use client'

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { HEADER_EVENT } from './Header'
import { CSS_EASE, prefersReducedMotion } from '@/lib/motion'

/*
 * Sticky filter bar. Sticks right under the header while the list scrolls;
 * when the header hides, the bar slides up into its place in step with it
 * (the `top` change is played back as a 250ms transform, FLIP-style, so the
 * bar never jumps). Marked data-bounce-counter so the bottom bounce leaves it
 * in place while stuck.
 */
const FilterBar = forwardRef<HTMLDivElement, { children: React.ReactNode }>(function FilterBar(
  { children },
  ref,
) {
  const barRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const [stuck, setStuck] = useState(false)
  useImperativeHandle(ref, () => barRef.current as HTMLDivElement)

  // Stuck = the line just above the bar has gone under the header.
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return
    const headerH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 64
    const io = new IntersectionObserver(
      ([entry]) => setStuck(!entry.isIntersecting && entry.boundingClientRect.top < headerH + 1),
      { rootMargin: `-${headerH + 1}px 0px 0px 0px` },
    )
    io.observe(sentinel)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const el = barRef.current
    if (!el) return
    const onHeader = (e: Event) => {
      const hidden = Boolean((e as CustomEvent<{ hidden: boolean }>).detail?.hidden)
      const before = el.getBoundingClientRect().top
      el.style.top = hidden ? '0px' : ''
      const after = el.getBoundingClientRect().top
      const delta = before - after
      if (Math.abs(delta) < 1 || prefersReducedMotion()) return
      el.animate([{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0)' }], {
        duration: 250,
        easing: CSS_EASE.standard,
      })
    }
    if (document.documentElement.hasAttribute('data-header-hidden')) el.style.top = '0px'
    window.addEventListener(HEADER_EVENT, onHeader)
    return () => window.removeEventListener(HEADER_EVENT, onHeader)
  }, [])

  return (
    <>
      <div ref={sentinelRef} aria-hidden className="h-px" />
      <div
        ref={barRef}
        data-bounce-counter=""
        className="sticky top-[var(--header-h)] z-[var(--z-sticky)] -mx-4 bg-[var(--color-background)] px-4 py-2 md:-mx-6 md:px-6"
      >
        {children}
        {/* hairline + soft shadow while stuck (opacity only) */}
        <span
          aria-hidden
          className={[
            'pointer-events-none absolute inset-x-0 top-full h-3 bg-gradient-to-b from-black/[0.08] to-transparent transition-opacity duration-[var(--dur-fast)] dark:from-black/40',
            stuck ? 'opacity-100' : 'opacity-0',
          ].join(' ')}
        />
      </div>
    </>
  )
})

export default FilterBar
