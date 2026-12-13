'use client'

import { useEffect, useId, useState } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import EntryCard from './EntryCard'
import AnimatedNumber from './AnimatedNumber'
import { DUR, EASE_STANDARD, SPRING_SMOOTH } from '@/lib/motion'
import type { Region } from '@/lib/points'

interface Props {
  region: Region
  selectedId?: string | null
  onSelect?: (id: string) => void
}

/*
 * One city as an accordion. Opening animates grid-template-rows 0fr → 1fr
 * (300ms, emphasized curve) with the chevron turning in step, and the cards
 * fade up one after another (small stagger, first 8 only). When the filters
 * change, cards that stay slide to their new place and the others fade out.
 * Collapsed content is inert, so it cannot be tabbed into.
 */
export default function RegionGroup({ region, selectedId, onSelect }: Props) {
  // All regions start collapsed.
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const reduce = useReducedMotion()

  // Auto-expand when one of this region's entries becomes selected (e.g. via map).
  useEffect(() => {
    if (selectedId && region.entries.some((e) => e._id === selectedId)) setOpen(true)
  }, [selectedId, region.entries])

  return (
    <div className="cv-region overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-xs)]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="press flex w-full items-center gap-3 px-4 py-3 text-start hover:bg-[var(--color-surface-raised)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-primary)] sm:px-5"
      >
        <span
          className={[
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] border transition-colors duration-[var(--dur-slow)]',
            open
              ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
              : 'border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-text-secondary)]',
          ].join(' ')}
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 21s-7-7.58-7-12a7 7 0 1 1 14 0c0 4.42-7 12-7 12Z" />
            <circle cx="12" cy="9" r="2.5" />
          </svg>
        </span>

        <span className="min-w-0 flex-1 truncate text-base font-extrabold text-[var(--color-text)]">
          {region.label}
        </span>

        <span className="flex h-7 min-w-7 items-center justify-center rounded-[var(--radius-pill)] bg-[var(--color-background)] px-2 text-xs font-bold text-[var(--color-text-secondary)]">
          <AnimatedNumber value={region.entries.length} />
        </span>

        <svg
          className="h-5 w-5 shrink-0 text-[var(--color-text-secondary)] transition-transform duration-300 ease-[var(--ease-emphasized)] motion-reduce:transition-none"
          style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)' }}
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      <div
        id={panelId}
        role="region"
        aria-label={region.label}
        className="grid transition-[grid-template-rows] duration-300 ease-[var(--ease-emphasized)] motion-reduce:transition-none"
        style={{ gridTemplateRows: open ? '1fr' : '0fr' }}
        // React 18 only writes `inert` as a string attribute
        {...((open ? {} : { inert: '' }) as Record<string, string>)}
      >
        <div className="min-h-0 overflow-hidden">
          <ul className="relative grid grid-cols-1 gap-3 border-t border-[var(--color-border)] p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-3">
            <AnimatePresence mode="popLayout" initial={false}>
              {region.entries.map((entry, i) => (
                <m.li
                  key={entry._id}
                  layout={reduce ? false : 'position'}
                  className="min-w-0"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, scale: 0.98, transition: { duration: DUR.fast, ease: EASE_STANDARD } }}
                  transition={{ duration: DUR.fast, layout: SPRING_SMOOTH }}
                >
                  <div
                    className="transition-[opacity,transform] duration-300 ease-[var(--ease-emphasized)] motion-reduce:transform-none motion-reduce:duration-150"
                    style={{
                      opacity: open ? 1 : 0,
                      transform: open ? 'none' : 'translateY(6px)',
                      transitionDelay: open && !reduce ? `${Math.min(i, 8) * 25}ms` : '0ms',
                    }}
                  >
                    <EntryCard entry={entry} isSelected={selectedId === entry._id} onSelect={onSelect} />
                  </div>
                </m.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
      </div>
    </div>
  )
}
