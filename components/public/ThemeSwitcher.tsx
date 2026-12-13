'use client'

import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { AnimatePresence, m } from 'framer-motion'
import { Moon, Sun } from 'lucide-react'
import { prefersReducedMotion, SPRING_SNAPPY } from '@/lib/motion'

/*
 * Light/dark toggle. The icon rotates and crossfades; where the browser has
 * the View Transitions API the whole page crossfades between themes (300ms,
 * see html.vt-theme in globals.css) instead of snapping.
 */
export default function ThemeSwitcher() {
  const [mounted, setMounted] = useState(false)
  const [dark, setDark] = useState(false)

  useEffect(() => {
    setMounted(true)
    const stored = localStorage.getItem('theme')
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    setDark(stored === 'dark' || (!stored && prefersDark))
  }, [])

  function toggle() {
    const next = !dark
    const apply = () => {
      flushSync(() => setDark(next))
      localStorage.setItem('theme', next ? 'dark' : 'light')
      document.documentElement.classList.toggle('dark', next)
      document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light')
    }
    const doc = document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } }
    if (typeof doc.startViewTransition !== 'function' || prefersReducedMotion()) {
      apply()
      return
    }
    const html = document.documentElement
    html.classList.add('vt-theme')
    doc
      .startViewTransition(apply)
      .finished.catch(() => {})
      .finally(() => html.classList.remove('vt-theme'))
  }

  if (!mounted) return <div className="h-10 w-10" />

  return (
    <m.button
      type="button"
      onClick={toggle}
      whileTap={{ scale: 0.9 }}
      transition={SPRING_SNAPPY}
      className="relative flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-text)] transition-colors hover:bg-[var(--color-background)]"
      aria-label={dark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <m.span
          key={dark ? 'sun' : 'moon'}
          className="flex"
          initial={{ opacity: 0, rotate: -90, scale: 0.6 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={{ opacity: 0, rotate: 90, scale: 0.6 }}
          transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
        >
          {dark ? <Sun className="h-5 w-5" aria-hidden /> : <Moon className="h-5 w-5" aria-hidden />}
        </m.span>
      </AnimatePresence>
    </m.button>
  )
}
