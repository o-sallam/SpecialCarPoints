'use client'

import { useEffect, useRef } from 'react'
import { m } from 'framer-motion'
import { Star } from 'lucide-react'
import AnimatedNumber from './AnimatedNumber'
import { SPRING_SNAPPY } from '@/lib/motion'
import { useElasticX } from '@/lib/hooks/use-elastic'
import type { CategoryId } from '@/lib/points'

const TIERS: { id: CategoryId; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'vip', label: 'VIP' },
  { id: 'standard', label: 'عادي' },
]

interface Props {
  value: CategoryId
  counts: Record<CategoryId, number>
  onChange: (value: CategoryId) => void
}

/*
 * Secondary filter (tier), combined with the type with AND. A smaller row of
 * chips that scrolls sideways when it does not fit: the hidden side fades out,
 * a selected chip that is partly off-screen scrolls into view, and the ends
 * are elastic on touch screens without native rubber-banding.
 */
export default function TierChips({ value, counts, onChange }: Props) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  useElasticX(scrollerRef, trackRef)

  // Edge fades: mark which ends have hidden chips (cheap reads, rAF-batched).
  useEffect(() => {
    const sc = scrollerRef.current
    if (!sc) return
    let raf = 0
    const update = () => {
      raf = 0
      const range = sc.scrollWidth - sc.clientWidth
      const pos = Math.abs(sc.scrollLeft)
      sc.toggleAttribute('data-fade-start', range > 1 && pos > 1)
      sc.toggleAttribute('data-fade-end', range > 1 && pos < range - 1)
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    sc.addEventListener('scroll', schedule, { passive: true })
    const ro = new ResizeObserver(schedule)
    ro.observe(sc)
    return () => {
      sc.removeEventListener('scroll', schedule)
      ro.disconnect()
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  function select(id: CategoryId, el: HTMLElement) {
    onChange(id)
    const sc = scrollerRef.current
    if (!sc) return
    const box = sc.getBoundingClientRect()
    const chip = el.getBoundingClientRect()
    if (chip.left < box.left || chip.right > box.right) {
      // Centre it, scrolling only the row (never the page).
      const delta = chip.left + chip.width / 2 - (box.left + box.width / 2)
      sc.scrollBy({ left: delta, behavior: 'smooth' })
    }
  }

  return (
    <div
      ref={scrollerRef}
      role="group"
      aria-label="الفئة"
      className="edge-fade no-scrollbar overflow-x-auto overscroll-x-contain"
    >
      <div ref={trackRef} className="flex w-max items-center gap-2 py-0.5">
        {TIERS.map((tier) => {
          const selected = tier.id === value
          return (
            <m.button
              key={tier.id}
              type="button"
              aria-pressed={selected}
              onClick={(e) => select(tier.id, e.currentTarget)}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_SNAPPY}
              className={[
                'flex h-9 shrink-0 items-center gap-1.5 rounded-[var(--radius-pill)] border px-3.5 text-sm font-semibold',
                'transition-[background-color,border-color,color] duration-[var(--dur-fast)] ease-[var(--ease-standard)]',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface)]',
                selected
                  ? 'border-transparent bg-[var(--color-button)] text-[var(--color-on-button)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text)]',
              ].join(' ')}
            >
              {tier.id === 'vip' && (
                <Star
                  className={`h-3.5 w-3.5 fill-current ${selected ? '' : 'text-[var(--color-vip)]'}`}
                  aria-hidden
                />
              )}
              <span className="whitespace-nowrap">{tier.label}</span>
              <span className={`text-xs ${selected ? 'text-white' : 'text-[var(--color-text-muted)]'}`}>
                <AnimatedNumber value={counts[tier.id]} />
              </span>
            </m.button>
          )
        })}
      </div>
    </div>
  )
}
