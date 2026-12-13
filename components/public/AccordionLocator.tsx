'use client'

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { Maximize2, Minimize2, X } from 'lucide-react'
import RegionGroup from './RegionGroup'
import EmptyState from './EmptyState'
import Hero from './Hero'
import FilterBar from './FilterBar'
import TypeSegmented from './TypeSegmented'
import TierChips from './TierChips'
import AnimatedNumber from './AnimatedNumber'
import MapSkeleton from './MapSkeleton'
import MapDetailSheet from './MapDetailSheet'
import { StoreFab, StoreCtaBand } from './StoreCta'
import { FloatingLayer, ScrollTopButton, ViewPill } from './FloatingControls'
import {
  filterByCategory,
  filterByType,
  groupByCity,
  TIER_IDS,
  type CategoryId,
  type POSEntry,
} from '@/lib/points'
import { countByType, TYPE_FILTERS, type TypeFilter } from '@/lib/point-type'
import { arabicNoun, NOUNS } from '@/lib/arabic-count'
import { CSS_EASE, DUR, EASE_OUT, EASE_STANDARD, haptic, prefersReducedMotion, SPRING_SMOOTH, staggerDelay, STAGGER_MAX_ITEMS } from '@/lib/motion'
import {
  collectionCenter,
  regionCenter,
  sortEntries,
  sortRegions,
} from '@/lib/utils/sort-by-direction'
import { useIsMobile } from '@/lib/hooks/use-is-mobile'
import { useScrollLock } from '@/lib/hooks/use-scroll-lock'

const MapView = dynamic(() => import('./MapView'), { ssr: false, loading: () => <MapSkeleton /> })

interface Props {
  points: POSEntry[]
}

type View = 'list' | 'map'

type MapMode = 'normal' | 'fullscreen'

type SelectionOrigin = 'map' | 'list' // feature 004 (contract 1)

interface Filters {
  type: TypeFilter
  tier: CategoryId
}
const DEFAULT_FILTERS: Filters = { type: 'all', tier: 'all' }

/** ?type=car_wash&tier=vip → filters; unknown values fall back to "all". */
function readFilters(search: string): Filters {
  const params = new URLSearchParams(search)
  const type = params.get('type') ?? ''
  const tier = params.get('tier') ?? ''
  return {
    type: (TYPE_FILTERS as readonly string[]).includes(type) ? (type as TypeFilter) : 'all',
    tier: TIER_IDS.includes(tier as CategoryId) ? (tier as CategoryId) : 'all',
  }
}

/** The current URL with the filters written in (defaults are left out). */
function filtersHref(f: Filters): string {
  const url = new URL(window.location.href)
  if (f.type === 'all') url.searchParams.delete('type')
  else url.searchParams.set('type', f.type)
  if (f.tier === 'all') url.searchParams.delete('tier')
  else url.searchParams.set('tier', f.tier)
  return url.pathname + url.search + url.hash
}

const sameFilters = (a: Filters, b: Filters) => a.type === b.type && a.tier === b.tier

// The page is static: the query string is only readable in the browser.
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

const NOUN_BY_TYPE: Record<TypeFilter, (typeof NOUNS)[keyof typeof NOUNS]> = {
  all: NOUNS.point,
  sale_point: NOUNS.salePoint,
  car_wash: NOUNS.carWash,
}

export default function AccordionLocator({ points }: Props) {
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS)
  const filtersRef = useRef<Filters>(DEFAULT_FILTERS)
  const [view, setView] = useState<View>('list')
  const viewRef = useRef<View>('list')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  // Feature 004: how the selection was made — 'map' taps open the detail
  // sheet with zero map movement; 'list' taps flyTo the point and also open
  // the sheet (see handleSelect / MapView).
  const [selectionOrigin, setSelectionOrigin] = useState<SelectionOrigin>('list')
  // bumped on each list-card tap so an effect can scroll the map to the top
  // of the viewport on mobile (see the effect before the return).
  const [scrollToMapTick, setScrollToMapTick] = useState(0)
  const reduceMotion = useReducedMotion()

  // --- feature 003: map mode (normal | fullscreen) + resize plumbing ---
  // mode is mirrored in a ref so the popstate/back path and idempotent guards
  // always read fresh state without stale closures; capturedScrollY is captured
  // BEFORE the fullscreen class swap and restored verbatim on minimize (C3.1/3.3).
  const [mapMode, setMapMode] = useState<MapMode>('normal')
  const [resizeSignal, setResizeSignal] = useState(0)
  const mapModeRef = useRef<MapMode>('normal')
  const capturedScrollYRef = useRef(0)
  const historyEntryRef = useRef(false) // a `{ scMap: 'expanded' }` entry is live
  const pendingBackRef = useRef(false) // history.back() queued, popstate not yet dispatched
  const mapWrapperRef = useRef<HTMLDivElement>(null)
  const isMobile = useIsMobile()
  useScrollLock(mapMode === 'fullscreen') // FR-009: lock background scroll while fullscreen (C3.2)

  const resultsRef = useRef<HTMLElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const filterBarRef = useRef<HTMLDivElement>(null)
  const topSentinelRef = useRef<HTMLDivElement>(null)
  const lockTimerRef = useRef<number>()

  const setMode = useCallback((mode: MapMode) => {
    mapModeRef.current = mode
    setMapMode(mode)
  }, [])

  // ---- filters: type AND tier; each control counts against the other one ----
  const byType = useMemo(() => filterByType(points, filters.type), [points, filters.type])
  const byTier = useMemo(() => filterByCategory(points, filters.tier), [points, filters.tier])
  const visible = useMemo(() => filterByCategory(byType, filters.tier), [byType, filters.tier])

  const typeCounts = useMemo(() => {
    const c = countByType(byTier)
    return { all: c.all, sale_point: c.sale_point, car_wash: c.car_wash }
  }, [byTier])
  const tierCounts = useMemo(() => {
    const vip = byType.filter((p) => p.vip).length
    return { all: byType.length, vip, standard: byType.length - vip }
  }, [byType])

  // hero: whole directory, not the current filter
  const totals = useMemo(() => countByType(points), [points])
  const vipCount = useMemo(() => points.filter((p) => p.vip).length, [points])
  const allRegionCount = useMemo(() => groupByCity(points).length, [points])

  // selected point derived from the filtered set — a point hidden by the
  // filter no longer exists, so selection (highlight/popup/sheet) clears
  // (research R9, quickstart S-12).
  const selectedPoint = useMemo(
    () => visible.find((p) => p._id === selectedId) ?? null,
    [visible, selectedId],
  )

  useEffect(() => {
    if (selectedId && !selectedPoint) setSelectedId(null)
  }, [selectedId, selectedPoint])

  // group points by city, then order BOTH list levels by geographic bearing
  // (east → north → west → south, see lib/utils/sort-by-direction.ts):
  //   level 1 — the accordion regions themselves, relative to the collection
  //             center (centroid of all region centers);
  //   level 2 — the cards inside each region, relative to that region's own
  //             centroid.
  // Stable: same-bucket / coordinate-less items keep their groupByCity order.
  const groups = useMemo(() => {
    const base = groupByCity(visible)
    const center = collectionCenter(base)
    const orderedRegions = center ? sortRegions(base, center) : base
    return orderedRegions.map((r) => {
      const rc = regionCenter(r)
      return { ...r, entries: rc ? sortEntries(r.entries, rc) : r.entries }
    })
  }, [visible])

  /**
   * Apply new filters. `push` adds a history entry (a user change); back and
   * forward pass false. The list keeps its height while cards leave and
   * enter, and if the user is deep in the list it is brought back to the top
   * of the results, under the sticky bar.
   */
  const applyFilters = useCallback((next: Filters, push: boolean) => {
    if (sameFilters(next, filtersRef.current)) return
    filtersRef.current = next

    const list = listRef.current
    if (list) {
      list.style.minHeight = `${list.offsetHeight}px`
      window.clearTimeout(lockTimerRef.current)
      lockTimerRef.current = window.setTimeout(() => {
        list.style.minHeight = ''
      }, 450)
    }

    const results = resultsRef.current
    const bar = filterBarRef.current
    if (results && bar) {
      const barBottom = bar.getBoundingClientRect().bottom
      const top = results.getBoundingClientRect().top
      if (top < barBottom) {
        window.scrollTo({
          top: window.scrollY + top - barBottom,
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        })
      }
    }

    if (push) {
      haptic()
      // Plain state: Next.js copies its own router state into the entry.
      window.history.pushState(null, '', filtersHref(next))
    }
    setFilters(next)
  }, [])

  const setType = useCallback((type: TypeFilter) => applyFilters({ ...filtersRef.current, type }, true), [applyFilters])
  const setTier = useCallback((tier: CategoryId) => applyFilters({ ...filtersRef.current, tier }, true), [applyFilters])
  const resetFilters = useCallback(() => applyFilters(DEFAULT_FILTERS, true), [applyFilters])

  // Shared links: read ?type=&tier= once, before the first paint after hydration.
  useIsomorphicLayoutEffect(() => {
    const initial = readFilters(window.location.search)
    if (!sameFilters(initial, DEFAULT_FILTERS)) {
      filtersRef.current = initial
      setFilters(initial)
    }
  }, [])

  // Back / forward between filter states.
  useEffect(() => {
    const onPopstate = () => applyFilters(readFilters(window.location.search), false)
    window.addEventListener('popstate', onPopstate)
    return () => window.removeEventListener('popstate', onPopstate)
  }, [applyFilters])

  useEffect(() => () => window.clearTimeout(lockTimerRef.current), [])

  /**
   * List ↔ map. With the View Transitions API the outgoing view fades and
   * shrinks to 0.98 while the incoming one fades in from 1.02 (250ms, CSS in
   * globals.css); otherwise a plain crossfade done with the Web Animations API.
   */
  const switchView = useCallback((next: View) => {
    if (next === viewRef.current) return
    viewRef.current = next
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> }
    }
    if (typeof doc.startViewTransition === 'function') {
      const html = document.documentElement
      html.classList.add('vt-view')
      doc
        .startViewTransition(() => flushSync(() => setView(next)))
        .finished.catch(() => {})
        .finally(() => html.classList.remove('vt-view'))
      return
    }
    const el = resultsRef.current
    if (!el || prefersReducedMotion()) {
      setView(next)
      return
    }
    const out = el.animate(
      [
        { opacity: 1, transform: 'scale(1)' },
        { opacity: 0, transform: 'scale(0.98)' },
      ],
      { duration: 120, easing: CSS_EASE.standard, fill: 'forwards' },
    )
    out.finished
      .then(() => {
        flushSync(() => setView(next))
        out.cancel()
        el.animate(
          [
            { opacity: 0, transform: 'scale(1.02)' },
            { opacity: 1, transform: 'scale(1)' },
          ],
          { duration: 160, easing: CSS_EASE.out },
        )
      })
      .catch(() => setView(next))
  }, [])

  // clicking a card (or a map marker) selects it and reveals it on the map.
  // Feature 004: origin distinguishes the two select paths (contract 1) —
  // list cards pass 'list' (flyTo the point + open the detail sheet),
  // MapView marker clicks pass 'map' (open the detail sheet, no map movement).
  const handleSelect = useCallback(
    (id: string, origin: SelectionOrigin = 'list') => {
      setSelectedId((prev) => (prev === id ? null : id))
      setSelectionOrigin(origin)
      switchView('map')
      if (origin === 'list') setScrollToMapTick((t) => t + 1)
    },
    [switchView],
  )

  // Expand — mobile-only (FR-012/FR-003): captures scroll BEFORE any class
  // change, pushes the single back-entry (FR-011, C3.4), bumps the resize
  // signal so the same mounted map invalidates at fullscreen size (FR-008, C1).
  const handleExpand = useCallback(() => {
    if (mapModeRef.current === 'fullscreen' || !isMobile) return
    capturedScrollYRef.current = window.scrollY // before class swap (C3.1)
    setResizeSignal((n) => n + 1)
    history.pushState({ scMap: 'expanded' }, '') // exactly one entry per expand
    historyEntryRef.current = true
    setMode('fullscreen')
  }, [isMobile, setMode])

  // Single exit path for BOTH minimize exits (C3.6): the actual state change.
  // Never calls closePopup / clears selectedId (C3.8); restores the captured
  // scroll AFTER the class swap, deferred to rAF so the passive body-unlock
  // effect has run (FR-006, C3.3; 'instant', never smooth, never top).
  const exitFullscreen = useCallback(() => {
    if (mapModeRef.current !== 'fullscreen') return // idempotent (C3.5/3.6)
    setResizeSignal((n) => n + 1)
    setMode('normal')
    requestAnimationFrame(() => {
      window.scrollTo({ top: capturedScrollYRef.current, behavior: 'instant' })
    })
  }, [setMode])

  // US6: back button/gesture minimizes only OUR entry (FR-011, C3.5). Gated on
  // historyEntryRef (see the long note in git history): any back traversal
  // while fullscreen minimizes; popstates while normal are left untouched.
  // The filter popstate handler above ignores these (the URL does not change).
  useEffect(() => {
    const onPopstate = () => {
      if (historyEntryRef.current) {
        historyEntryRef.current = false
        pendingBackRef.current = false
        exitFullscreen()
      }
    }
    window.addEventListener('popstate', onPopstate)
    return () => window.removeEventListener('popstate', onPopstate)
  }, [exitFullscreen])

  // Minimize button — pops the pushed entry via history.back() when present so
  // button-minimize and back-minimize converge on the same popstate code path.
  const handleMinimize = useCallback(() => {
    if (mapModeRef.current !== 'fullscreen') return
    if (historyEntryRef.current) {
      if (!pendingBackRef.current) {
        pendingBackRef.current = true
        history.back()
      }
    } else {
      exitFullscreen()
    }
  }, [exitFullscreen])

  // Pressing a list card enters the map view; on mobile, bring the map to the
  // top of the viewport. Deferred one frame so the map wrapper is mounted.
  useEffect(() => {
    if (!scrollToMapTick || !isMobile) return
    const raf = requestAnimationFrame(() => {
      mapWrapperRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
    })
    return () => cancelAnimationFrame(raf)
  }, [scrollToMapTick, isMobile])

  // ---- floating controls visibility ----
  const [resultsInView, setResultsInView] = useState(true)
  const [pastTop, setPastTop] = useState(false)
  useEffect(() => {
    const results = resultsRef.current
    const sentinel = topSentinelRef.current
    if (!results || !sentinel) return
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === results) setResultsInView(e.isIntersecting)
        else setPastTop(!e.isIntersecting && e.boundingClientRect.top < 0)
      }
    })
    io.observe(results)
    io.observe(sentinel)
    return () => io.disconnect()
  }, [])

  const mapFullscreen = mapMode === 'fullscreen'
  const sheetOpen = view === 'map' && !!selectedPoint
  const overlayOpen = mapFullscreen || sheetOpen
  const pillVisible = resultsInView && visible.length > 0 && !overlayOpen
  const filtered = filters.type !== 'all' || filters.tier !== 'all'

  const resultsNoun = arabicNoun(visible.length, NOUN_BY_TYPE[filters.type])
  const regionsNoun = arabicNoun(groups.length, NOUNS.regionAfterFi)

  return (
    <div className="relative">
      {/* ~1.5 screens down: past it, the back-to-top button shows */}
      <div ref={topSentinelRef} aria-hidden className="pointer-events-none absolute start-0 top-[150vh] h-px w-px" />

      <Hero
        salePoints={totals.sale_point}
        carWashes={totals.car_wash}
        regionCount={allRegionCount}
        vipCount={vipCount}
      />

      {/* Hero fold sentinel (1px, invisible): while it is on screen the user is
          still in the hero region and the navbar CTA owns the store link, so
          the floating CTA stays hidden (components/public/StoreCta.tsx). */}
      <div data-store-cta-fold="" aria-hidden className="h-px w-full" />

      {/* Filters + results share one parent: a sticky element only sticks
          within its parent, so the bar stays under the header for the whole list. */}
      <div className="container pt-4 md:pt-8">
        <FilterBar ref={filterBarRef}>
          <div
            role="region"
            aria-label="تصفية النقاط"
            className="mx-auto flex max-w-3xl flex-col gap-2 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-[var(--shadow-sm)]"
          >
            <TypeSegmented value={filters.type} counts={typeCounts} onChange={setType} />
            <TierChips value={filters.tier} counts={tierCounts} onChange={setTier} />
          </div>
        </FilterBar>

        <div className="mx-auto mt-2 flex max-w-3xl flex-wrap items-center gap-2 text-sm text-[var(--color-text-secondary)]">
          <p aria-hidden className="tnum">
            <b className="text-[var(--color-text)]">
              <AnimatedNumber value={visible.length} />
            </b>{' '}
            {resultsNoun} في{' '}
            <b className="text-[var(--color-text)]">
              <AnimatedNumber value={groups.length} />
            </b>{' '}
            {regionsNoun}
          </p>
          <p className="sr-only" aria-live="polite">
            {visible.length} {resultsNoun} في {groups.length} {regionsNoun}
          </p>
          <AnimatePresence initial={false}>
            {filtered && (
              <m.button
                key="clear"
                type="button"
                onClick={resetFilters}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                whileTap={{ scale: 0.96 }}
                transition={{ duration: DUR.fast, ease: EASE_STANDARD }}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-[var(--radius-pill)] border border-[var(--color-border)] px-3 text-xs font-semibold text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
                مسح الفلاتر
              </m.button>
            )}
          </AnimatePresence>
        </div>

        {/* List / Map */}
        <section ref={resultsRef} className="results-vt pb-12 pt-4 md:pt-6" aria-label="النتائج">
          {visible.length === 0 ? (
            <>
              <EmptyState onReset={resetFilters} />
              <StoreCtaBand className="mx-auto mt-4 max-w-3xl" />
            </>
          ) : view === 'map' ? (
            <>
              <div
                ref={mapWrapperRef}
                data-no-bounce=""
                className={
                  mapMode === 'fullscreen'
                    ? // NOTE: `isolate` (not .map-isolate) — .map-isolate's position:relative/z-index
                      // would otherwise override `fixed`/`z-[var(--z-overlay)]`.
                      'isolate fixed inset-0 z-[var(--z-overlay)] overflow-hidden rounded-none border-0'
                    : 'isolate relative z-[var(--z-map)] h-[70vh] overflow-hidden rounded-none border border-[var(--color-border)] shadow-[var(--shadow-md)] sm:h-[75vh] [margin-inline:calc(-1*var(--space-4))] border-x-0 md:rounded-[var(--radius-xl)] md:border-x md:[margin-inline:0]'
                }
              >
                {/* Wrapper class matrix (contract C2): normal-mobile = full-bleed card;
                    normal-desktop = card; fullscreen = fixed viewport overlay. The
                    mounted MapView is NEVER remounted — size changes are followed
                    by invalidateSize via resizeSignal (R1). */}
                {isMobile && mapMode === 'normal' && (
                  <button
                    type="button"
                    aria-label="تكبير الخريطة"
                    onClick={(e) => {
                      e.stopPropagation()
                      handleExpand()
                    }}
                    className="press absolute start-4 top-4 z-[1001] flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] text-[var(--color-text)] shadow-[var(--shadow-md)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)]"
                  >
                    <Maximize2 className="h-5 w-5" aria-hidden />
                  </button>
                )}

                {/* Minimize — visible at ANY width while fullscreen (FR-005/FR-014). */}
                {mapMode === 'fullscreen' && (
                  <button
                    type="button"
                    aria-label="تصغير الخريطة"
                    onClick={(e) => {
                      e.stopPropagation()
                      handleMinimize()
                    }}
                    className="press absolute start-4 top-4 z-[1001] flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] text-[var(--color-text)] shadow-[var(--shadow-md)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)]"
                  >
                    <Minimize2 className="h-5 w-5" aria-hidden />
                  </button>
                )}

                <MapView
                  points={visible}
                  selectedId={selectedId}
                  onSelect={handleSelect}
                  selectionOrigin={selectionOrigin}
                  resizeSignal={resizeSignal}
                />
              </div>

              {/* Detail bottom sheet (feature 004) — Radix portals it to body. */}
              {selectedPoint && (
                <MapDetailSheet point={selectedPoint} onClose={() => setSelectedId(null)} />
              )}
            </>
          ) : (
            <div ref={listRef} className="relative mx-auto flex max-w-3xl flex-col gap-3">
              <AnimatePresence mode="popLayout" initial={false}>
                {groups.map((region, i) => (
                  <m.div
                    key={region.id}
                    layout={reduceMotion ? false : 'position'}
                    initial={i < STAGGER_MAX_ITEMS ? { opacity: 0, y: 8 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.98, transition: { duration: DUR.fast, ease: EASE_STANDARD } }}
                    transition={{
                      duration: reduceMotion ? DUR.fast : DUR.base,
                      ease: EASE_OUT,
                      delay: reduceMotion ? 0 : staggerDelay(i),
                      layout: SPRING_SMOOTH,
                    }}
                  >
                    <RegionGroup
                      region={region}
                      selectedId={selectedId}
                      onSelect={(id) => handleSelect(id, 'list')}
                    />
                  </m.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </section>
      </div>

      {/* End-of-page conversion moment */}
      <section className="container pb-24 md:pb-16">
        <StoreCtaBand className="mx-auto max-w-3xl" />
      </section>

      <FloatingLayer>
        <ViewPill
          view={view}
          visible={pillVisible}
          onToggle={() => switchView(view === 'list' ? 'map' : 'list')}
        />
        <ScrollTopButton visible={pastTop && !overlayOpen} />
        {/* Persistent store CTA — home page only, single arbitrated instance. */}
        <StoreFab
          mapFullscreen={mapFullscreen}
          sheetOpen={sheetOpen}
          overMap={view === 'map'}
          inlineCtaKey={visible.length === 0 ? 'empty' : view}
          raised={pillVisible}
        />
      </FloatingLayer>
    </div>
  )
}
