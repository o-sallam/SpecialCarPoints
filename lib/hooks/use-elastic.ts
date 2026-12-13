'use client'

/*
 * lib/hooks/use-elastic.ts
 * Rubber-band overscroll for touch screens that do not have one natively.
 *
 *  - useElasticBottom: the page's bottom edge. Dragging up past the end pulls
 *    the content with growing resistance and springs back on release; a fast
 *    fling into the end gives a small automatic bounce (max 40px). The top edge
 *    is left alone so pull-to-refresh keeps working.
 *  - useElasticX: both ends of a horizontal scroller, RTL-aware.
 *
 * Never on iOS/iPadOS (Safari already rubber-bands, so this would bounce twice),
 * never with a mouse, never with reduced motion. Listeners are passive: native
 * scrolling is never blocked; the effect only starts once native scrolling has
 * nothing left to scroll. Only transform is animated, and will-change is set
 * for the duration of a bounce only.
 */

import { useEffect, type RefObject } from 'react'
import { animate, type AnimationPlaybackControls } from 'framer-motion'
import { EASE_OUT, isAppleTouch, prefersReducedMotion, rubberBand, SPRING_SMOOTH } from '@/lib/motion'

const MAX_PULL = 120
const MAX_FLING = 40
const MAX_PULL_X = 80

function elasticSupported(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(pointer: coarse)').matches && !isAppleTouch() && !prefersReducedMotion()
}

/** True when a scroll lock (fullscreen map, dialogs) is on. */
function scrollLocked(): boolean {
  return document.body.style.overflow === 'hidden' || document.documentElement.style.overflow === 'hidden'
}

const SKIP = '.leaflet-container, [data-no-bounce], [role="dialog"]'

export function useElasticBottom(rootRef: RefObject<HTMLElement>) {
  useEffect(() => {
    const root = rootRef.current
    if (!root || !elasticSupported()) return
    const html = document.documentElement

    // Cached so the scroll handler never reads layout.
    let maxScroll = 0
    const measure = () => {
      maxScroll = html.scrollHeight - window.innerHeight
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(root)
    window.addEventListener('resize', measure, { passive: true })

    const atBottom = () => maxScroll > 0 && window.scrollY >= maxScroll - 1

    // ---- the offset (content moves up by `offset` px) ----
    let offset = 0
    let anim: AnimationPlaybackControls | null = null
    let counters: HTMLElement[] = []

    function setOffset(v: number) {
      offset = v
      root!.style.transform = v ? `translate3d(0, ${-v}px, 0)` : ''
      // Stuck sticky bars stay put, like the header (which is outside root).
      for (const el of counters) el.style.translate = v ? `0 ${v}px` : ''
    }
    function begin() {
      anim?.stop()
      anim = null
      if (root!.style.willChange) return
      root!.style.willChange = 'transform'
      counters = Array.from(root!.querySelectorAll<HTMLElement>('[data-bounce-counter]')).filter((el) => {
        const top = parseFloat(getComputedStyle(el).top) || 0
        return el.getBoundingClientRect().top <= top + 1
      })
    }
    function finish() {
      anim = null
      setOffset(0)
      root!.style.willChange = ''
      counters = []
    }
    function springBack() {
      anim?.stop()
      anim = animate(offset, 0, { ...SPRING_SMOOTH, onUpdate: setOffset, onComplete: finish })
    }

    // ---- drag past the bottom ----
    let touching = false
    let tracking = false
    let decided = false
    let active = false
    let startX = 0
    let startY = 0
    let anchorY = 0
    let lastY = 0

    function onStart(e: TouchEvent) {
      touching = true
      const t = e.touches[0]
      tracking =
        e.touches.length === 1 && !scrollLocked() && !(e.target as Element | null)?.closest?.(SKIP)
      decided = false
      active = false
      startX = t.clientX
      startY = anchorY = lastY = t.clientY
      if (tracking && offset > 0) {
        // Catch a bounce in flight and keep pulling from where it is.
        anim?.stop()
        anim = null
        active = true
        decided = true
        anchorY = t.clientY + (offset * MAX_PULL) / (0.55 * (MAX_PULL - Math.min(offset, MAX_PULL - 1)))
      }
    }

    function onMove(e: TouchEvent) {
      if (!tracking) return
      const t = e.touches[0]
      if (!decided) {
        const dx = Math.abs(t.clientX - startX)
        const dy = Math.abs(t.clientY - startY)
        if (dx < 6 && dy < 6) return
        decided = true
        if (dx > dy) {
          tracking = false
          return
        }
      }
      const y = t.clientY
      const movingDown = y > lastY
      lastY = y

      if (!active) {
        // Native scrolling until the page has reached its end and the finger
        // keeps pushing up.
        if (!atBottom() || movingDown) {
          anchorY = y
          return
        }
        active = true
        begin()
      } else if (movingDown) {
        // Reversing: let go of the bounce and hand back to native scrolling.
        active = false
        anchorY = y
        springBack()
        return
      }
      setOffset(rubberBand(anchorY - y, MAX_PULL))
    }

    function onEnd(e: TouchEvent) {
      if (e.touches.length > 0) return
      touching = false
      tracking = false
      if (offset > 0 && !anim) springBack()
      active = false
    }

    // ---- fling into the bottom ----
    let raf = 0
    let lastSY = window.scrollY
    let lastST = 0
    let velocity = 0
    let overscrollOff = false

    function tick(now: number) {
      raf = 0
      const y = window.scrollY
      const dt = now - lastST
      const wasAbove = lastSY < maxScroll - 1
      const v = dt > 0 && dt < 100 ? (y - lastSY) / dt : 0
      const prev = velocity
      velocity = v
      lastSY = y
      lastST = now

      // At the bottom, switch off any native overscroll effect so it never
      // doubles ours. Never at the top: pull-to-refresh stays.
      const off = atBottom() && y > 0
      if (off !== overscrollOff) {
        overscrollOff = off
        html.style.overscrollBehaviorY = off ? 'none' : ''
      }

      const speed = Math.max(v, prev) // the last frame is often clipped by the end
      if (!touching && wasAbove && y >= maxScroll - 1 && speed > 0.6 && !anim && offset === 0 && !scrollLocked()) {
        begin()
        const amp = Math.min(MAX_FLING, speed * 14)
        anim = animate(0, amp, {
          duration: 0.12,
          ease: EASE_OUT,
          onUpdate: setOffset,
          onComplete: springBack,
        })
      }
    }
    function onScroll() {
      if (!raf) raf = requestAnimationFrame(tick)
    }

    window.addEventListener('touchstart', onStart, { passive: true })
    window.addEventListener('touchmove', onMove, { passive: true })
    window.addEventListener('touchend', onEnd, { passive: true })
    window.addEventListener('touchcancel', onEnd, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      window.removeEventListener('touchstart', onStart)
      window.removeEventListener('touchmove', onMove)
      window.removeEventListener('touchend', onEnd)
      window.removeEventListener('touchcancel', onEnd)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', measure)
      ro.disconnect()
      if (raf) cancelAnimationFrame(raf)
      anim?.stop()
      finish()
      html.style.overscrollBehaviorY = ''
    }
  }, [rootRef])
}

/**
 * Elastic ends for a horizontal scroller. `trackRef` is the element inside the
 * scroller that is moved; the scroller itself keeps native scrolling.
 */
export function useElasticX(scrollerRef: RefObject<HTMLElement>, trackRef: RefObject<HTMLElement>) {
  useEffect(() => {
    const sc = scrollerRef.current
    const track = trackRef.current
    if (!sc || !track || !elasticSupported()) return
    const tr: HTMLElement = track

    const rtl = getComputedStyle(sc).direction === 'rtl'
    const range = () => sc.scrollWidth - sc.clientWidth
    // Finger moving right lowers scrollLeft, moving left raises it. RTL runs
    // from 0 (start) down to -range; LTR from 0 up to range.
    const canLower = () => (rtl ? sc.scrollLeft > -range() + 1 : sc.scrollLeft > 1)
    const canRaise = () => (rtl ? sc.scrollLeft < -1 : sc.scrollLeft < range() - 1)

    let offset = 0
    let anim: AnimationPlaybackControls | null = null
    let tracking = false
    let decided = false
    let active = false
    let startX = 0
    let startY = 0
    let anchorX = 0
    let lastX = 0

    const set = (v: number) => {
      offset = v
      tr.style.transform = v ? `translate3d(${v}px, 0, 0)` : ''
    }
    const release = () => {
      anim?.stop()
      anim = animate(offset, 0, {
        ...SPRING_SMOOTH,
        onUpdate: set,
        onComplete: () => {
          anim = null
          set(0)
          tr.style.willChange = ''
        },
      })
    }

    function onStart(e: TouchEvent) {
      const t = e.touches[0]
      tracking = e.touches.length === 1 && range() > 1
      decided = false
      active = false
      startX = anchorX = lastX = t.clientX
      startY = t.clientY
      if (anim && offset !== 0) {
        anim.stop()
        anim = null
        set(0)
        tr.style.willChange = ''
      }
    }

    function onMove(e: TouchEvent) {
      if (!tracking) return
      const t = e.touches[0]
      if (!decided) {
        const dx = Math.abs(t.clientX - startX)
        const dy = Math.abs(t.clientY - startY)
        if (dx < 6 && dy < 6) return
        decided = true
        if (dy > dx) {
          tracking = false
          return
        }
      }
      const x = t.clientX
      const step = x - lastX
      lastX = x
      if (!active) {
        const blocked = (step > 0 && !canLower()) || (step < 0 && !canRaise())
        if (!blocked) {
          anchorX = x
          return
        }
        active = true
        anchorX = x - step
        tr.style.willChange = 'transform'
      }
      const drag = x - anchorX
      if (drag === 0 || Math.sign(step) === -Math.sign(drag)) {
        // Reversing: spring back and let native scrolling continue.
        active = false
        anchorX = x
        release()
        return
      }
      set(Math.sign(drag) * rubberBand(Math.abs(drag), MAX_PULL_X))
    }

    function onEnd() {
      tracking = false
      active = false
      if (offset !== 0) release()
    }

    sc.addEventListener('touchstart', onStart, { passive: true })
    sc.addEventListener('touchmove', onMove, { passive: true })
    sc.addEventListener('touchend', onEnd, { passive: true })
    sc.addEventListener('touchcancel', onEnd, { passive: true })
    return () => {
      sc.removeEventListener('touchstart', onStart)
      sc.removeEventListener('touchmove', onMove)
      sc.removeEventListener('touchend', onEnd)
      sc.removeEventListener('touchcancel', onEnd)
      anim?.stop()
      set(0)
      tr.style.willChange = ''
    }
  }, [scrollerRef, trackRef])
}
