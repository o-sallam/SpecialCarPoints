'use client'

import { useRef } from 'react'
import { LayoutGroup, m } from 'framer-motion'
import { Droplet, LayoutGrid, Store, type LucideIcon } from 'lucide-react'
import AnimatedNumber from './AnimatedNumber'
import { SPRING_SNAPPY } from '@/lib/motion'
import type { TypeFilter } from '@/lib/point-type'

const OPTIONS: { id: TypeFilter; label: string; icon: LucideIcon }[] = [
  { id: 'all', label: 'الكل', icon: LayoutGrid },
  { id: 'sale_point', label: 'نقاط بيع', icon: Store },
  { id: 'car_wash', label: 'مغاسل', icon: Droplet },
]

interface Props {
  value: TypeFilter
  counts: Record<TypeFilter, number>
  onChange: (value: TypeFilter) => void
}

/*
 * The main filter: what kind of point. A segmented control (radio group) with
 * an icon and a live count per option. The selected pill slides between
 * segments on a snappy spring; labels crossfade their colour in 150ms.
 * Arrow keys move the selection (mirrored in RTL), like native radios.
 */
export default function TypeSegmented({ value, counts, onChange }: Props) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const index = OPTIONS.findIndex((o) => o.id === value)

  function onKeyDown(e: React.KeyboardEvent) {
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']
    if (!keys.includes(e.key)) return
    e.preventDefault()
    const rtl = document.documentElement.dir === 'rtl'
    let next = index
    if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = OPTIONS.length - 1
    else if (e.key === 'ArrowUp' || e.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) next = index - 1
    else next = index + 1
    next = (next + OPTIONS.length) % OPTIONS.length
    onChange(OPTIONS[next].id)
    refs.current[next]?.focus()
  }

  return (
    <LayoutGroup id="type-filter">
      <div
        role="radiogroup"
        aria-label="نوع النقطة"
        onKeyDown={onKeyDown}
        className="grid w-full grid-cols-3 gap-1 rounded-[var(--radius-pill)] border border-[var(--color-border)] bg-[var(--color-background)] p-1"
      >
        {OPTIONS.map((opt, i) => {
          const selected = opt.id === value
          const Icon = opt.icon
          return (
            <m.button
              key={opt.id}
              ref={(el) => {
                refs.current[i] = el
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(opt.id)}
              whileTap={{ scale: 0.97 }}
              transition={SPRING_SNAPPY}
              className={[
                'relative flex min-h-[48px] min-w-0 items-center justify-center rounded-[var(--radius-pill)] px-1.5 py-1 text-sm font-bold sm:min-h-[44px] transition-colors duration-[var(--dur-fast)] ease-[var(--ease-standard)]',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface)]',
                selected
                  ? 'text-[var(--color-on-button)]'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text)]',
              ].join(' ')}
            >
              {selected && (
                <m.span
                  layoutId="type-pill"
                  aria-hidden
                  className="absolute inset-0 rounded-[var(--radius-pill)] bg-[var(--color-button)] shadow-[var(--shadow-sm)]"
                  transition={SPRING_SNAPPY}
                />
              )}
              {/* phones: count under the label, so labels never truncate */}
              <span className="relative flex min-w-0 flex-col items-center leading-tight sm:flex-row sm:gap-1.5">
                <span className="flex min-w-0 items-center gap-1.5">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden />
                  <span className="truncate">{opt.label}</span>
                </span>
                <span
                  className={[
                    'shrink-0 text-xs font-semibold transition-colors duration-[var(--dur-fast)]',
                    selected ? 'text-white' : 'text-[var(--color-text-muted)]',
                  ].join(' ')}
                >
                  <AnimatedNumber value={counts[opt.id]} />
                </span>
              </span>
            </m.button>
          )
        })}
      </div>
    </LayoutGroup>
  )
}
