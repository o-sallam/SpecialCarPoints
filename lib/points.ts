/*
 * lib/points.ts
 * Types + grouping + category config + display-name composition for the POS
 * locator.
 *
 * Display strings are GENERATED here from city/neighborhood references and
 * never stored in the database. Composition may change freely as UI copy —
 * the "نقطة بيع" prefix was dropped (mobile-friendly, cleaner card titles);
 * the remaining "مدينة" prefix is also UI copy, not data.
 */

import { matchesTypeFilter, type PointType, type TypeFilter } from '@/lib/point-type'

/** A single point-of-sale entry, normalized for the UI. */
export interface POSEntry {
  _id: string
  cityId: string
  cityName: string
  /** city class (مدينة | محافظة | منطقة) — makes the composed name explicit */
  cityType: string
  neighborhoodId: string | null
  neighborhoodName: string | null
  extraLabel: string | null
  /** composed display name, e.g. "مدينة الرياض حي السويدي" (UI-only) */
  displayName: string
  vip: boolean
  /** sale_point | car_wash | both */
  type: PointType
  googleMapUrl: string
  lat: number | null
  lng: number | null
  /** free-form contact fields; empty string when absent */
  whatsapp?: string
  email?: string
  phone?: string
}

/** Tier filter (VIP / standard). Combined with the type filter using AND. */
export type CategoryId = 'all' | 'vip' | 'standard'
export const TIER_IDS: readonly CategoryId[] = ['all', 'vip', 'standard']

export interface CategoryMeta {
  id: CategoryId
  label: string
  /** token/var or hex used for the chip dot + entry accent */
  color: string
}

export const CATEGORY_META: CategoryMeta[] = [
  { id: 'all', label: 'الكل', color: 'var(--color-primary)' },
  { id: 'vip', label: 'VIP', color: 'var(--color-vip)' },
  { id: 'standard', label: 'عادي', color: 'var(--color-text-secondary)' },
]

/** A group of entries sharing one city (kept named `Region` to match the
 *  existing RegionGroup component; `id` is the city ObjectId hex string). */
export interface Region {
  /** city ObjectId hex string — stable React key */
  id: string
  /** city name, used as the accordion header label */
  label: string
  entries: POSEntry[]
}

/**
 * Compose the human-readable sales-point name. UI-only — never persisted.
 * Always prefixes city with "مدينة" regardless of stored city type.
 *   "مدينة " + city + (" حي " + neighborhood | " " + extraLabel | "")
 */
export function composeDisplayName(
  cityName: string,
  cityType: string, // kept for backward compatibility, but unused
  neighborhoodName: string | null,
  extraLabel: string | null,
): string {
  let s = 'مدينة ' + cityName
  if (neighborhoodName) s += ' حي ' + neighborhoodName
  else if (extraLabel) s += ' ' + extraLabel
  return s
}

/** Keep only entries matching a category (VIP tier). */
export function filterByCategory(entries: POSEntry[], category: CategoryId): POSEntry[] {
  if (category === 'all') return entries
  if (category === 'vip') return entries.filter((e) => e.vip)
  return entries.filter((e) => !e.vip)
}

/** Keep only entries matching the type filter (sale_point / car_wash include "both"). */
export function filterByType(entries: POSEntry[], filter: TypeFilter): POSEntry[] {
  return filter === 'all' ? entries : entries.filter((e) => matchesTypeFilter(e.type, filter))
}

/** A point is active unless explicitly set to false. Older docs seeded
 *  before the `active` flag was introduced have no field and stay visible.
 *  Loosely typed to accept raw mongo docs (typed call sites use POSEntry). */
export function isActive(point: { active?: boolean } | Record<string, unknown>): boolean {
  return (point as { active?: boolean })?.active !== false
}

/**
 * Group entries by city (bucket key = e.cityId, display label = e.cityName),
 * drop empty groups, sort by entry count desc then city name — busiest city
 * leads.
 */
export function groupByCity(entries: POSEntry[]): Region[] {
  const buckets = new Map<string, POSEntry[]>()
  for (const e of entries) {
    const key = e.cityId || 'unknown'
    const arr = buckets.get(key) ?? []
    arr.push(e)
    buckets.set(key, arr)
  }
  return [...buckets.entries()]
    .map(([id, list]) => ({
      id,
      label: list[0]?.cityName || 'مدن أخرى',
      entries: list,
    }))
    .sort((a, b) => b.entries.length - a.entries.length || a.label.localeCompare(b.label, 'ar'))
}

/** Build a wa.me deep link from a raw whatsapp value (number or URL). */
export function toWhatsAppLink(value: string): string {
  const digits = value.replace(/[^0-9]/g, '')
  return digits ? `https://wa.me/${digits}` : value
}

/** A value is callable if it contains at least 7 digits. */
export function isCallablePhone(value: string): boolean {
  return value.replace(/[^0-9]/g, '').length >= 7
}
