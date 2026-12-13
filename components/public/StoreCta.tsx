'use client'

import { Store } from 'lucide-react'
import { useElementVisibility } from '@/lib/hooks/use-element-visibility'
import {
  resolveStoreCtaSlot,
  STORE_LABEL,
  STORE_NEW_TAB_HINT,
  STORE_URL,
} from '@/lib/store-cta'

/*
 * StoreCta — the home page's persistent store call-to-action.
 *
 * One floating instance, mounted once by AccordionLocator. It appears only when
 * no other store CTA is reachable on screen (navbar button, inline band,
 * footer links) — see lib/store-cta.ts + plans/task-persistent-store-cta.md §3.
 *
 * Kept mounted while inactive (so the exit transition plays) but fully inert:
 * opacity-0 + pointer-events-none + aria-hidden + tabIndex -1, so it never
 * swallows taps on the map/list and never doubles the navbar link for screen
 * readers or keyboard users.
 */

const HEADER_CTA = '[data-store-cta="header"]'
const FOLD_SENTINEL = '[data-store-cta-fold]'
const INLINE_CTA = '[data-store-cta="inline"]'
const FOOTER = 'footer'

/** Hide the FAB once the footer's top edge reaches 75% of the viewport height. */
const FOOTER_MARGIN = '0px 0px -25% 0px'

interface StoreFabProps {
  /** AccordionLocator mapMode === 'fullscreen' */
  mapFullscreen: boolean
  /** the sales-point detail sheet is open */
  sheetOpen: boolean
  /** map view is showing — stronger elevation/contrast over the tiles */
  overMap: boolean
  /** changes whenever an inline CTA can have mounted/unmounted */
  inlineCtaKey?: string | number | boolean
  /** the list/map pill is showing: on phones, sit above it instead of beside it */
  raised?: boolean
}

export function StoreFab({
  mapFullscreen,
  sheetOpen,
  overMap,
  inlineCtaKey,
  raised = false,
}: StoreFabProps) {
  // initial: true → SSR and first paint assume the navbar owns the CTA, so the
  // FAB never flashes at the top of the page before the observers report.
  const headerCtaVisible = useElementVisibility(HEADER_CTA, {
    minRatio: 0.3, // Lower threshold - header 30% visible counts as reachable (was 0.5)
    initial: true,
  })
  // Negative top margin makes the fold trigger EARLIER - sentinel is considered
  // "scrolled out" when it's still 150px below viewport top, so FAB appears sooner
  const foldVisible = useElementVisibility(FOLD_SENTINEL, { 
    rootMargin: '-150px 0px 0px 0px', // Trigger 150px earlier
    initial: true 
  })
  const inlineCtaVisible = useElementVisibility(INLINE_CTA, { initial: false }, inlineCtaKey)
  const footerNear = useElementVisibility(FOOTER, {
    rootMargin: FOOTER_MARGIN,
    initial: false,
  })

  const slot = resolveStoreCtaSlot({
    mapFullscreen,
    sheetOpen,
    headerCtaVisible,
    belowFold: !foldVisible,
    inlineCtaVisible,
    footerNear,
  })
  const active = slot === 'fab'

  return (
    // position: logical inline-end + safe-area aware, above content/header,
    // below dropdowns (50), the fullscreen map (1000) and the sheet (1001).
    // The wrapper lifts the button above the list/map pill on phones.
    <div
      className={[
        'pointer-events-none fixed bottom-[calc(var(--space-4)+env(safe-area-inset-bottom))] end-[var(--space-4)] z-[var(--z-cta)] md:bottom-[var(--space-6)] md:end-[var(--space-6)]',
        'transition-transform duration-[var(--dur-base)] ease-[var(--ease-standard)] motion-reduce:transition-none',
        raised ? 'max-md:-translate-y-[60px]' : '',
      ].join(' ')}
    >
      <a
        href={STORE_URL}
        target="_blank"
        rel="noopener noreferrer"
        data-store-cta="fab"
        aria-hidden={!active}
        tabIndex={active ? 0 : -1}
        className={[
          // shape — matches the navbar CTA (pill, button blue, bold) at a 48px tap target
          'inline-flex min-h-[48px] items-center gap-2 rounded-[var(--radius-pill)] bg-[var(--color-button)] px-5 text-sm font-bold text-[var(--color-on-button)]',
          'transition-[opacity,transform] duration-[var(--dur-base)] ease-[var(--ease-out)] motion-reduce:transition-none motion-reduce:transform-none',
          'hover:bg-[var(--color-button-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)]',
          overMap ? 'shadow-[var(--shadow-lg)] ring-1 ring-black/10' : 'shadow-[var(--shadow-md)]',
          active
            ? 'pointer-events-auto translate-y-0 scale-100 opacity-100 active:scale-[0.97]'
            : 'pointer-events-none translate-y-3 scale-95 opacity-0',
        ].join(' ')}
      >
        <Store className="h-[18px] w-[18px]" aria-hidden />
        <span className="whitespace-nowrap">{STORE_LABEL}</span>
        <span className="sr-only">({STORE_NEW_TAB_HINT})</span>
      </a>
    </div>
  )
}

/**
 * StoreCtaBand — in-flow store CTA. Any mounted band suppresses the floating
 * pill (it is observed through `[data-store-cta="inline"]`), so the page shows
 * one CTA in the position that fits the section.
 */
export function StoreCtaBand({ className = '' }: { className?: string }) {
  return (
    <div
      data-store-cta="inline"
      className={[
        'flex flex-col items-center gap-4 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-6 text-center shadow-[var(--shadow-xs)] sm:flex-row sm:justify-between sm:text-start',
        className,
      ].join(' ')}
    >
      <div className="min-w-0">
        <h2 className="text-base font-extrabold text-[var(--color-text)] sm:text-lg">
          تسوّق أونلاين من متجر Special Car
        </h2>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
          اطّلع على منتجات العناية بالسيارة في المتجر الإلكتروني.
        </p>
      </div>
      <a
        href={STORE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="press inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[var(--radius-pill)] bg-[var(--color-button)] px-5 text-sm font-bold text-[var(--color-on-button)] shadow-[var(--shadow-sm)] hover:bg-[var(--color-button-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)]"
      >
        <Store className="h-[18px] w-[18px]" aria-hidden />
        <span className="whitespace-nowrap">زيارة المتجر</span>
        <span className="sr-only">({STORE_NEW_TAB_HINT})</span>
      </a>
    </div>
  )
}
