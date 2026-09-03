/*
 * lib/store-cta.ts
 * Single source of truth for the home page's store call-to-action: destination,
 * copy, and the pure arbitration rule that decides WHICH ONE of the possible
 * CTA slots may be visible at any moment (never two at once).
 *
 * Pure module — no React, no DOM. All state lives in the components/hooks.
 */

/** Exact destination the navbar CTA uses today (components/public/Header.tsx). */
export const STORE_URL = 'https://specialcarsa.com/'

/** Visible label — identical to the navbar CTA so the two read as one control. */
export const STORE_LABEL = 'المتجر'

/** Screen-reader-only suffix: every store link opens a new tab. */
export const STORE_NEW_TAB_HINT = 'يفتح في نافذة جديدة'

/** Which store CTA owns the screen right now. */
export type StoreCtaSlot = 'hidden' | 'fab'

export interface StoreCtaState {
  /** the map is currently a fullscreen fixed overlay (AccordionLocator mapMode) */
  mapFullscreen: boolean
  /** the sales-point detail bottom sheet is open */
  sheetOpen: boolean
  /** the navbar CTA is at least half on screen */
  headerCtaVisible: boolean
  /** the hero fold sentinel has scrolled out of view */
  belowFold: boolean
  /** an in-flow (inline) store CTA is on screen */
  inlineCtaVisible: boolean
  /** the footer has come up into the lower quarter of the viewport */
  footerNear: boolean
}

/**
 * The one-at-a-time rule. Order matters — first matching guard wins.
 * See plans/task-persistent-store-cta.md §3 for the rationale per guard.
 */
export function resolveStoreCtaSlot(state: StoreCtaState): StoreCtaSlot {
  if (state.mapFullscreen) return 'hidden' // fullscreen map overlay owns the viewport
  if (state.sheetOpen) return 'hidden' // detail sheet owns the bottom of the screen
  if (state.headerCtaVisible) return 'hidden' // navbar CTA is reachable
  if (!state.belowFold) return 'hidden' // still in the hero region
  if (state.inlineCtaVisible) return 'hidden' // section supplies its own CTA
  if (state.footerNear) return 'hidden' // footer has its own store links
  return 'fab'
}
