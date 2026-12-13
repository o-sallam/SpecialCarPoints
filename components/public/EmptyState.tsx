'use client'

import { m } from 'framer-motion'
import { RotateCcw, SearchX } from 'lucide-react'
import { DUR, EASE_OUT } from '@/lib/motion'

interface Props {
  onReset?: () => void
}

/** Shown when the filters match nothing. */
export default function EmptyState({ onReset }: Props) {
  return (
    <m.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: DUR.base, ease: EASE_OUT }}
      role="status"
      className="mx-auto flex max-w-3xl flex-col items-center justify-center rounded-[var(--radius-xl)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] px-6 py-14 text-center"
    >
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-background)] text-[var(--color-text-secondary)]">
        <SearchX className="h-8 w-8" strokeWidth={1.5} aria-hidden />
      </div>
      <h3 className="text-lg font-bold text-[var(--color-text)]">لا توجد نتائج مطابقة</h3>
      <p className="mt-1 max-w-sm text-sm text-[var(--color-text-secondary)]">
        لا توجد نقاط تطابق الفلاتر المختارة حاليًا. أعد ضبط الفلاتر لعرض جميع النقاط.
      </p>
      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className="press mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-pill)] bg-[var(--color-button)] px-5 text-sm font-bold text-[var(--color-on-button)] hover:bg-[var(--color-button-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface)]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden />
          إعادة ضبط الفلاتر
        </button>
      )}
    </m.div>
  )
}
