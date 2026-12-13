'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import ThemeSwitcher from './ThemeSwitcher'
import { STORE_LABEL, STORE_URL } from '@/lib/store-cta'

/** Fired on window when the header hides or shows: detail { hidden: boolean }. */
export const HEADER_EVENT = 'sc:header'

/*
 * Floating header. Hides (translateY -100%) once the page has scrolled down
 * more than 8px past the header, and comes back on any scroll up. 250ms on
 * the standard curve. The sticky filter bar listens to HEADER_EVENT and moves
 * up into the freed space (components/public/FilterBar.tsx).
 */
export default function Header() {
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    const html = document.documentElement
    let last = window.scrollY
    let down = 0
    let raf = 0
    let isHidden = false
    // Cached so the scroll path never reads layout.
    let maxScroll = 0
    let headerH = 64
    const measure = () => {
      maxScroll = html.scrollHeight - window.innerHeight
      headerH = parseFloat(getComputedStyle(html).getPropertyValue('--header-h')) || 64
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)

    const set = (next: boolean) => {
      if (next === isHidden) return
      isHidden = next
      setHidden(next)
      html.toggleAttribute('data-header-hidden', next)
      window.dispatchEvent(new CustomEvent(HEADER_EVENT, { detail: { hidden: next } }))
    }

    const tick = () => {
      raf = 0
      const y = window.scrollY
      // A scroll lock (fullscreen map) pins the page; keep the current state.
      if (document.body.style.overflow === 'hidden') {
        last = y
        return
      }
      const d = y - last
      last = y
      if (y <= 0) {
        down = 0
        set(false)
        return
      }
      if (y > maxScroll + 1) return // rubber-banding past the end: not a real scroll up
      if (d > 0) {
        down += d
        if (down > 8 && y > headerH) set(true)
      } else if (d < 0) {
        down = 0
        set(false)
      }
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(tick)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', measure, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', measure)
      ro.disconnect()
      if (raf) cancelAnimationFrame(raf)
      html.removeAttribute('data-header-hidden')
    }
  }, [])

  return (
    <header
      className="sticky top-0 z-40 h-[var(--header-h)] border-b border-[var(--color-border)] bg-[var(--color-surface)] transition-transform duration-[var(--dur-base)] ease-[var(--ease-standard)] motion-reduce:transition-none"
      style={{ transform: hidden ? 'translateY(-100%)' : 'translateY(0)' }}
    >
      <div className="container grid h-full grid-cols-3 items-center">
        {/* start (right in RTL) — theme toggle */}
        <div className="flex items-center justify-start">
          <ThemeSwitcher />
        </div>

        {/* center — logo, exactly centered */}
        <Link
          href="/"
          aria-label="Special Car — الصفحة الرئيسية"
          className="flex items-center justify-center justify-self-center"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/special-car-logo.avif"
            alt="Special Car"
            className="h-8 w-auto object-contain sm:h-9 dark:hidden"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/darkmode-special-car-logo.png"
            alt="Special Car"
            className="hidden h-8 w-auto object-contain sm:h-9 dark:block"
          />
        </Link>

        {/* end (left in RTL) — store */}
        <div className="flex items-center justify-end">
          <a
            href={STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-store-cta="header"
            className="press inline-flex min-h-[40px] items-center rounded-[var(--radius-pill)] bg-[var(--color-button)] px-4 text-sm font-bold text-[var(--color-on-button)] shadow-[var(--shadow-sm)] hover:bg-[var(--color-button-hover)]"
          >
            {STORE_LABEL}
          </a>
        </div>
      </div>
    </header>
  )
}
