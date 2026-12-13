'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, m } from 'framer-motion'
import { ArrowUp, List, Map as MapIcon } from 'lucide-react'
import { EASE_STANDARD, haptic, prefersReducedMotion, SPRING_SNAPPY } from '@/lib/motion'

/*
 * Floating controls live in a portal on <body>: the bottom bounce moves the
 * page content with a transform, which would otherwise drag fixed children
 * along with it.
 */
export function FloatingLayer({ children }: { children: React.ReactNode }) {
  const [host, setHost] = useState<HTMLElement | null>(null)
  useEffect(() => setHost(document.body), [])
  return host ? createPortal(<div className="public-portal">{children}</div>, host) : null
}

/**
 * List ↔ map toggle: a pill at the bottom centre, above the iOS home
 * indicator. Both labels sit in one grid cell so the pill keeps its width and
 * the icon and label crossfade in place.
 */
export function ViewPill({
  view,
  visible,
  onToggle,
}: {
  view: 'list' | 'map'
  visible: boolean
  onToggle: () => void
}) {
  const toMap = view === 'list'
  const faces = [
    { id: 'map', on: toMap, icon: MapIcon, label: 'عرض الخريطة' },
    { id: 'list', on: !toMap, icon: List, label: 'عرض القائمة' },
  ]
  return (
    <AnimatePresence>
      {visible && (
        <m.div
          key="view-pill"
          className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--space-4)+env(safe-area-inset-bottom))] z-[var(--z-cta)] flex justify-center md:bottom-[var(--space-6)]"
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.96 }}
          transition={SPRING_SNAPPY}
        >
          <m.button
            type="button"
            onClick={onToggle}
            whileTap={{ scale: 0.96 }}
            transition={SPRING_SNAPPY}
            className="pointer-events-auto grid min-h-[48px] items-center rounded-[var(--radius-pill)] bg-[var(--color-text)] px-5 text-sm font-bold text-[var(--color-background)] shadow-[var(--shadow-lg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)]"
          >
            {faces.map(({ id, on, icon: Icon, label }) => (
              <m.span
                key={id}
                aria-hidden={!on}
                className="col-start-1 row-start-1 flex items-center justify-center gap-2 whitespace-nowrap"
                initial={false}
                animate={{ opacity: on ? 1 : 0, y: on ? 0 : id === 'map' ? -8 : 8, rotate: on ? 0 : -8 }}
                transition={{ duration: 0.22, ease: EASE_STANDARD }}
              >
                <Icon className="h-[18px] w-[18px]" aria-hidden />
                {label}
              </m.span>
            ))}
          </m.button>
        </m.div>
      )}
    </AnimatePresence>
  )
}

/** Back-to-top button, shown once the page is ~1.5 screens down. */
export function ScrollTopButton({ visible }: { visible: boolean }) {
  return (
    <AnimatePresence>
      {visible && (
        <m.button
          key="scroll-top"
          type="button"
          aria-label="العودة إلى أعلى الصفحة"
          onClick={() => {
            haptic()
            window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
          }}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.6 }}
          whileTap={{ scale: 0.9 }}
          transition={SPRING_SNAPPY}
          className="fixed bottom-[calc(var(--space-4)+env(safe-area-inset-bottom))] start-[var(--space-4)] z-[var(--z-cta)] flex h-12 w-12 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] shadow-[var(--shadow-lg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] md:bottom-[var(--space-6)] md:start-[var(--space-6)]"
        >
          <ArrowUp className="h-5 w-5" aria-hidden />
        </m.button>
      )}
    </AnimatePresence>
  )
}
