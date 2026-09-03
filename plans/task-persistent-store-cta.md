# Task: Persistent, section-aware "المتجر" CTA on the home page

**Scope:** home page only (`app/(public)/page.tsx` → `components/public/AccordionLocator.tsx`).
**Goal:** the store CTA is reachable at every scroll position, with **exactly one instance visible at a time**.
**No new dependencies.** No changes to `/about`, `/sales-points`, `/sales-points-partners`, `/location/[id]`, or the admin area.

---

## 0. Rules for the implementer

1. Touch **only** the files listed in §4. Do not "improve" neighbouring code, do not reformat files.
2. Copy the code blocks in §5 as-is. They already use this repo's conventions: design tokens (`var(--color-*)`, `var(--radius-*)`, `var(--duration)`, `var(--ease-out)`), logical RTL properties (`start-*` / `end-*`, never `left`/`right`), `'use client'` on anything with hooks.
3. **Do not** add `framer-motion` / `AnimatePresence` (it is in `package.json` but unused anywhere in the app — keep it that way). All motion is CSS/Tailwind.
4. **Do not** put the floating CTA in `app/(public)/layout.tsx` — that would leak it onto every public page.
5. Preserve `target="_blank" rel="noopener noreferrer"` on every store link (security requirement, matches the existing navbar link).
6. Finish with §6 (build + lint + manual matrix). Do not report done before `npm run build` passes.

---

## 1. Current state (verified in the repo)

| Fact | Location |
|---|---|
| The store button is a single `<a>` labelled `المتجر` → `https://specialcarsa.com/`, in the third grid cell of the navbar | `components/public/Header.tsx`, the `{/* end (left in RTL) — store */}` block |
| The navbar is `sticky top-0 z-40` and hides itself with `-translate-y-full` after scrolling **down** >10px past `scrollY > 80`; shows again on any >10px scroll **up** | `components/public/Header.tsx`, `onScroll` + the `hidden ? '-translate-y-full' : 'translate-y-0'` class |
| Therefore the CTA is off-screen for the entire downward reading flow — this is the bug being fixed | — |
| The header is rendered by the shared public layout, so it is **not** home-page-specific | `app/(public)/layout.tsx` |
| Home page renders one client component | `app/(public)/page.tsx` → `<AccordionLocator points={points} />` |
| Home page section order: `Hero` (full-bleed, `min-h-[280px]` / `md:min-h-[380px]`) → controls `<section>` (filters + view toggle) → list/map `<section>` → `Footer` (from the layout) | `components/public/AccordionLocator.tsx` return block |
| The home page has **no** `id`/anchor on any section — section tracking must be added | — |
| Map view has two extra states the CTA must respect: `mapMode === 'fullscreen'` (`fixed inset-0 z-[var(--z-overlay)]`, body scroll locked) and the detail bottom sheet (`MapDetailSheet`, `z-[calc(var(--z-overlay)+1)]`, occupies up to `85dvh` at the bottom) | `AccordionLocator.tsx`, `components/ui/sheet.tsx` |
| z-index tokens: `--z-map: 0`, `--z-sticky: 30`, `--z-header: 40`, `--z-dropdown: 50`, `--z-overlay: 1000`, `--z-toast: 1100`. There is **no** token between header and dropdown | `app/globals.css` |
| Leaflet zoom control sits physically **top-left**; the expand/minimize button sits at `start-4 top-4` (physically **top-right** in RTL); attribution is disabled | `MapView.tsx`, `AccordionLocator.tsx` |
| The footer already contains store links (`specialcarsa.com`, quick links) | `components/public/Footer.tsx` |
| `env(safe-area-inset-bottom)` is already used for bottom-anchored UI | `MapDetailSheet.tsx` |
| Available: `lucide-react@1.28.0` (exports `Store`, `ShoppingBag`, `ExternalLink`), Tailwind 3.4 (logical `start-*`/`end-*`, `motion-reduce:`), Next 14.2 | `package.json` |
| There is **no test runner** in the repo (`__tests__/` is empty, no jest/vitest/playwright) | — |

---

## 2. Chosen approach, and what was rejected

**Chosen — one floating CTA + one arbitration rule.** A single `StoreFab` instance is mounted by the home page. Its visibility is decided by a **pure function** over six booleans, and it only ever appears when no other store CTA is reachable on screen. Visibility of the other CTAs (navbar button, inline bands, footer) is measured with `IntersectionObserver` on the real DOM elements, so there is exactly one source of truth and the two CTAs can never be on screen together.

Why measure instead of re-deriving: duplicating the navbar's scroll heuristic in a second place is the most likely way to end up with both buttons visible at once (the clutter the user explicitly wants avoided). Observing the actual navbar button means the FAB automatically stays correct if the header's hide rules ever change.

**Rejected:**
- *Disable the navbar auto-hide.* Fixes reachability but throws away the vertical space the auto-hide buys on phones, and it changes every public page, not just the home page.
- *Sticky sub-bar under the navbar.* Permanently eats ~48px of a scarce mobile viewport, and it needs its own hide logic to avoid double chrome when the navbar slides back in — the same problem, moved down 64px.
- *Several independently mounted buttons, each with its own scroll logic.* No single arbiter → guaranteed flicker and double-visible states.

---

## 3. Visibility contract

Precedence, first match wins (implemented verbatim in `resolveStoreCtaSlot`):

| # | Condition | Result | Why |
|---|---|---|---|
| 1 | `mapFullscreen` | `hidden` | Fullscreen map is a `z-1000` overlay with its own minimize control; a CTA on top is clutter and would fight Leaflet controls. |
| 2 | `sheetOpen` | `hidden` | The bottom sheet owns the bottom of the screen (up to `85dvh`) and has its own action buttons. |
| 3 | `headerCtaVisible` (navbar button ≥50% on screen) | `hidden` | The navbar CTA is reachable — one instance only. |
| 4 | `!belowFold` (hero fold sentinel still on screen) | `hidden` | Hard guard: the FAB can never appear in the hero region, even if the observer in #3 misreports. |
| 5 | `inlineCtaVisible` (an in-flow store CTA is on screen) | `hidden` | The section supplies its own CTA in a better position → the FAB retracts. |
| 6 | `footerNear` (footer entered the lower quarter of the viewport) | `hidden` | The footer already has store links; the FAB would cover them. |
| 7 | otherwise | `fab` | Floating pill, bottom + inline-end, above content. |

Position per section, resulting from the table above:

- **Hero:** navbar button only.
- **Controls + list view:** floating pill, bottom inline-end (physically bottom-left under `dir="rtl"` — the same side the navbar button sits on, so it reads as the button detaching from the navbar).
- **Map view (normal):** same position (clear of the top-left zoom control and the top-right expand button), with a stronger shadow/ring for contrast over tiles.
- **Map fullscreen / sheet open:** nothing.
- **Empty state and pre-footer (Phase 6):** in-flow band, FAB retracted.
- **Footer:** the footer's own links.

---

## 4. File map

**Create**
- `lib/store-cta.ts` — URL, labels, types, pure `resolveStoreCtaSlot()`.
- `lib/hooks/use-element-visibility.ts` — SSR-safe IntersectionObserver hook.
- `components/public/StoreCta.tsx` — `StoreFab` (+ `StoreCtaBand` in Phase 6).

**Modify (minimal, surgical)**
- `app/globals.css` — add one token: `--z-cta: 45`.
- `components/public/Header.tsx` — add one attribute: `data-store-cta="header"`. Attribute only: no class, style, markup or behaviour change, safe for the pages that share the header.
- `components/public/AccordionLocator.tsx` — add the fold sentinel, mount `StoreFab`, (Phase 6) mount the bands.

**Do not touch:** `app/(public)/layout.tsx`, `Footer.tsx`, `EmptyState.tsx`, `MapView.tsx`, `MapDetailSheet.tsx`, `Hero.tsx`, anything under `app/(admin)` or `app/api`.

---

## 5. Tasks

### T1 — z-index token

`app/globals.css`, in the `:root` block, in the `/* ---- z-index ---- */` group. Insert one line **after** `--z-header: 40;`:

```css
    --z-cta: 45; /* floating store CTA — above content/header, below dropdowns & overlays */
```

Acceptance: token exists once, in `:root` only (it is not theme-dependent, so nothing goes in `[data-theme='dark']`).

---

### T2 — pure arbitration module

Create `lib/store-cta.ts`:

```ts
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
```

Acceptance: no imports, no DOM/React references; `resolveStoreCtaSlot` is the only exported function.

---

### T3 — visibility hook

Create `lib/hooks/use-element-visibility.ts`:

```ts
'use client'

import { useEffect, useState } from 'react'

interface Options {
  /** IntersectionObserver rootMargin — shrink/grow the viewport rect. */
  rootMargin?: string
  /** minimum intersectionRatio that counts as "visible". */
  minRatio?: number
  /** value used on the server, before the first callback, and when no element matches. */
  initial?: boolean
}

/**
 * SSR-safe "is any element matching `selector` visible in the viewport?".
 *
 * Selector-based (not ref-based) on purpose: the observed elements live in
 * different React trees — the navbar CTA is rendered by the shared public
 * layout, the footer too — so refs cannot reach them from the home page.
 * Targets are tagged with `data-store-cta="…"` attributes.
 *
 * All matches are observed and ORed together, so several inline CTAs can share
 * one selector. `resubscribeKey` re-runs the subscription when the set of
 * matching elements can have changed (conditionally rendered CTAs).
 */
export function useElementVisibility(
  selector: string,
  options: Options = {},
  resubscribeKey?: string | number | boolean,
): boolean {
  const { rootMargin = '0px', minRatio = 0, initial = false } = options
  const [visible, setVisible] = useState(initial)

  useEffect(() => {
    const targets = Array.from(document.querySelectorAll(selector))
    if (targets.length === 0) {
      setVisible(initial)
      return
    }

    // Track each target separately so "any visible" survives multiple matches.
    const shown = new Set<Element>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= minRatio) {
            shown.add(entry.target)
          } else {
            shown.delete(entry.target)
          }
        }
        setVisible(shown.size > 0)
      },
      { rootMargin, threshold: minRatio > 0 ? [0, minRatio, 1] : [0, 1] },
    )

    targets.forEach((el) => observer.observe(el))
    return () => observer.disconnect() // StrictMode-safe: full teardown per run
  }, [selector, rootMargin, minRatio, initial, resubscribeKey])

  return visible
}
```

Acceptance: returns `initial` during SSR and when nothing matches; `observer.disconnect()` in cleanup; no `window`/`document` access outside the effect.

---

### T4 — the floating CTA component

Create `components/public/StoreCta.tsx`:

```tsx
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
}

export function StoreFab({
  mapFullscreen,
  sheetOpen,
  overMap,
  inlineCtaKey,
}: StoreFabProps) {
  // initial: true → SSR and first paint assume the navbar owns the CTA, so the
  // FAB never flashes at the top of the page before the observers report.
  const headerCtaVisible = useElementVisibility(HEADER_CTA, {
    minRatio: 0.5, // half-visible (mid slide-in) already counts as reachable
    initial: true,
  })
  const foldVisible = useElementVisibility(FOLD_SENTINEL, { initial: true })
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
    <a
      href={STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      data-store-cta="fab"
      aria-hidden={!active}
      tabIndex={active ? 0 : -1}
      className={[
        // position: logical inline-end + safe-area aware, above content/header,
        // below dropdowns (50), the fullscreen map (1000) and the sheet (1001).
        'fixed bottom-[calc(var(--space-4)+env(safe-area-inset-bottom))] end-[var(--space-4)] z-[var(--z-cta)] md:bottom-[var(--space-6)] md:end-[var(--space-6)]',
        // shape — matches the navbar CTA (pill, primary, bold) at a 48px tap target
        'inline-flex min-h-[48px] items-center gap-2 rounded-[var(--radius-pill)] bg-[var(--color-primary)] px-5 text-sm font-bold text-white',
        'transition-[opacity,transform] duration-[var(--duration)] ease-[var(--ease-out)] motion-reduce:transition-none motion-reduce:transform-none',
        'hover:bg-[var(--color-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)]',
        overMap ? 'shadow-[var(--shadow-lg)] ring-1 ring-black/10' : 'shadow-[var(--shadow-md)]',
        active
          ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
          : 'pointer-events-none translate-y-3 scale-95 opacity-0',
      ].join(' ')}
    >
      <Store className="h-[18px] w-[18px]" aria-hidden />
      <span className="whitespace-nowrap">{STORE_LABEL}</span>
      <span className="sr-only">({STORE_NEW_TAB_HINT})</span>
    </a>
  )
}
```

Acceptance: file starts with `'use client'`; no `left-`/`right-` utilities; the inactive state sets **all three** of `pointer-events-none`, `aria-hidden`, `tabIndex={-1}`.

---

### T5 — tag the navbar CTA

`components/public/Header.tsx`, the existing store link. Add **only** the `data-store-cta` attribute:

```tsx
        {/* end (left in RTL) — store */}
        <div className="flex items-center justify-end">
          <a
            href="https://specialcarsa.com/"
            target="_blank"
            rel="noopener noreferrer"
            data-store-cta="header"
            className="inline-flex items-center rounded-[var(--radius-pill)] bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-white shadow-[var(--shadow-sm)] transition-colors hover:bg-[var(--color-primary-hover)]"
          >
            المتجر
          </a>
        </div>
```

Acceptance: `git diff components/public/Header.tsx` shows exactly one added line. No class, markup, or scroll-logic change.

---

### T6 — mount the sentinel + the FAB on the home page

`components/public/AccordionLocator.tsx`, three edits.

**6a — import** (after the `import Hero from './Hero'` line):

```tsx
import { StoreFab } from './StoreCta'
```

**6b — fold sentinel**, immediately after the `<Hero … />` element:

```tsx
      {/* Hero fold sentinel (1px, invisible): while it is on screen the user is
          still in the hero region and the navbar CTA owns the store link, so
          the floating CTA stays hidden (components/public/StoreCta.tsx). */}
      <div data-store-cta-fold="" aria-hidden className="h-px w-full" />
```

**6c — the FAB**, as the last child of the component's root `<div>`, i.e. after the closing `</section>` of the list/map section and before the final `</div>`:

```tsx
      {/* Persistent store CTA — home page only, single arbitrated instance. */}
      <StoreFab
        mapFullscreen={mapMode === 'fullscreen'}
        sheetOpen={view === 'map' && !!selectedPoint}
        overMap={view === 'map'}
        inlineCtaKey={visible.length === 0 ? 'empty' : view}
      />
```

Notes: `mapMode`, `view`, `selectedPoint` and `visible` are existing values in that component — do not add new state, do not rename anything. `selectedPoint` is already derived from the filtered set, so the FAB reappears automatically when a filter clears the selection.

Acceptance: `npm run build` passes; the FAB is absent at the top of the page, appears after scrolling ~300px down, and disappears while the navbar is sliding back in.

---

### T7 — motion, a11y, and RTL polish (part of the same PR)

Verify each, fix if the copied code drifted:

- Reduced motion: with `prefers-reduced-motion: reduce` the FAB fades only (no slide/scale) — `motion-reduce:transition-none motion-reduce:transform-none` present.
- Keyboard: with the FAB hidden, Tab order never lands on it; with it visible, Tab reaches it and shows the focus ring.
- Screen reader: only one `المتجر` link is exposed at any time.
- Tap target ≥ 44px (the pill is `min-h-[48px]`), and it clears the iOS home indicator via `env(safe-area-inset-bottom)`.
- RTL: the pill sits on the inline-end side (physically **left** under `dir="rtl"`), clear of Leaflet's top-left zoom control and the top-right expand button.
- Contrast: white on `--color-primary` in both themes (light `#2563eb`, dark `#60a5fa`). If the dark-theme pill fails AA against white text, switch its label to `text-[var(--color-text)]`-on-`--color-surface` with a primary ring **only in dark** — report this instead of silently restyling both themes.

---

### T8 — (optional, do last) inline CTA bands

Only after T1–T7 are verified. This adds the "position adapts to the section" behaviour with a real in-flow CTA in the two places where a floating pill is the weaker choice.

**8a** — append to `components/public/StoreCta.tsx`:

```tsx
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
        className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[var(--radius-pill)] bg-[var(--color-primary)] px-5 text-sm font-bold text-white shadow-[var(--shadow-sm)] transition-colors duration-[var(--duration)] hover:bg-[var(--color-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)]"
      >
        <Store className="h-[18px] w-[18px]" aria-hidden />
        <span className="whitespace-nowrap">زيارة المتجر</span>
        <span className="sr-only">({STORE_NEW_TAB_HINT})</span>
      </a>
    </div>
  )
}
```

**8b** — in `AccordionLocator.tsx`, import it alongside `StoreFab` and place two bands:

1. In the empty-state branch, as a sibling **after** `<EmptyState onReset={handleReset} />` (do not edit `EmptyState.tsx`): wrap the two in a fragment and give the band `className="mt-4"`.
2. Between the list/map `</section>` and the `<StoreFab …/>`: `<section className="container pb-12"><StoreCtaBand /></section>` — the end-of-page conversion moment, and the hand-off target for the retracting pill.

Acceptance: in the empty state and at the bottom of the page the floating pill is gone and the band is visible; nowhere on the page are two store CTAs visible at once.

---

## 6. Verification

**Required commands** (from the repo root):

```bash
npm run lint
npm run build
```

**Optional truth-table check of the pure resolver** (uses the already-installed `tsx`; creates nothing inside the repo):

```bash
cat > /tmp/store-cta-check.ts <<'EOF'
import { resolveStoreCtaSlot, type StoreCtaState } from '/home/osallam/docs/SpecialCarPoints/lib/store-cta'
const base: StoreCtaState = { mapFullscreen: false, sheetOpen: false, headerCtaVisible: false, belowFold: true, inlineCtaVisible: false, footerNear: false }
const cases: [Partial<StoreCtaState>, string][] = [
  [{}, 'fab'],
  [{ mapFullscreen: true }, 'hidden'],
  [{ sheetOpen: true }, 'hidden'],
  [{ headerCtaVisible: true }, 'hidden'],
  [{ belowFold: false }, 'hidden'],
  [{ inlineCtaVisible: true }, 'hidden'],
  [{ footerNear: true }, 'hidden'],
]
let bad = 0
for (const [patch, want] of cases) {
  const got = resolveStoreCtaSlot({ ...base, ...patch })
  if (got !== want) { bad++; console.error('FAIL', JSON.stringify(patch), 'want', want, 'got', got) }
}
console.log(bad === 0 ? 'resolver OK' : `${bad} failing case(s)`)
EOF
npx tsx /tmp/store-cta-check.ts && rm /tmp/store-cta-check.ts
```

**Manual matrix** — `npm run dev`, home page (`/`) only. Every row must hold in **both** themes:

| # | State | Expected |
|---|---|---|
| 1 | Page load, top of page (mobile 375px and desktop 1440px) | Navbar CTA visible, **no** floating pill, no flash of it during hydration |
| 2 | Scroll down past the hero | Navbar slides up, pill fades/slides in at bottom inline-end |
| 3 | Small scroll up | Navbar returns, pill retracts — never both on screen at once |
| 4 | List view, mid-page | Pill visible, does not cover any card's action icons on 375px |
| 5 | Switch to map view (normal) | Pill visible, clear of the top-left zoom control and the top-right expand button |
| 6 | Tap a marker / card → detail sheet opens | Pill gone; reappears after the sheet closes |
| 7 | Expand map to fullscreen (mobile) | Pill gone; minimize (button **and** hardware back) restores the previous state and the pill |
| 8 | Filter to an empty result (Phase 6) | Band visible, pill gone |
| 9 | Scroll to the footer | Pill retracted before it can cover the footer's store links |
| 10 | Keyboard only | Tab never focuses the hidden pill; focus ring visible when it is active |
| 11 | Chrome DevTools → *Emulate prefers-reduced-motion: reduce* | Pill fades, no slide/scale |
| 12 | Click the pill | Opens `https://specialcarsa.com/` in a new tab |

Report anything in the matrix that cannot be reproduced, with the row number.

---

## 7. Pitfalls

1. **IntersectionObserver vs the header's `transform`.** The navbar hides with `-translate-y-full`, and IO uses the *transformed* box, so a hidden navbar reports `isIntersecting: false`. Confirm with matrix row 3. If a browser misbehaves and the pill never appears (or never hides), the fallback is to keep the fold sentinel guard and additionally mirror the header's scroll rule in `StoreFab` (`scrollY > 80` + downward direction, `passive` listener, rAF-throttled). Use the fallback **only** if row 3 fails, and say so in the hand-off note.
2. **First-paint flash.** `headerCtaVisible` and `foldVisible` must default to `true`. Any other default renders the pill during SSR/first paint at the top of the page.
3. **Never remove the inactive pill's `pointer-events-none`** — an invisible fixed element would eat taps on the map and on the last list card.
4. `position: fixed` breaks inside a transformed ancestor. The pill must stay a direct child of `AccordionLocator`'s root `<div>`; do not nest it inside the map wrapper (which becomes `fixed inset-0` in fullscreen) or inside any animated container.
5. **Do not** raise `--z-cta` above `--z-dropdown` (50). The pill must lose to the fullscreen map (1000), the sheet overlay (1001) and toasts (1100).
6. `sonner`'s `<Toaster>` is mounted in the root layout but never called anywhere today. Its default position is the physical bottom-right, while the pill sits at the inline-end (physically bottom-left in RTL) — no overlap. If toasts are added later, re-check row 4.
7. React 18 in this repo: `aria-hidden` + `tabIndex={-1}` is the inert pattern. Do not use the `inert` prop (not typed in React 18).
8. `STORE_URL` in `lib/store-cta.ts` intentionally duplicates the URLs already hard-coded in `Header.tsx` (with trailing slash) and `Footer.tsx` (without). Do **not** refactor those two files in this task — they are shared across pages. Note the inconsistency for a follow-up.

---

## 8. Out of scope

Header hide/show heuristics; any other public page; the footer; sticky sub-bars; analytics/click tracking; copy changes to the navbar button; centralising `STORE_URL` across `Header.tsx`/`Footer.tsx`; adding a test framework (none exists — verification is §6).
