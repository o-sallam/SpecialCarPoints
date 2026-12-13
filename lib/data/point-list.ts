/*
 * lib/data/point-list.ts
 * Shared read path for GET /api/sales-points and GET /api/sales-points/counts:
 * resolve each stored point to its display shape, then apply the query-string
 * filters. Server-only (reads through the cached getPlaces).
 */

import { getPlaces } from '@/lib/data/places'
import { getCitiesById } from '@/lib/data/cities'
import { getNeighborhoodsById } from '@/lib/data/neighborhoods'
import { composeDisplayName } from '@/lib/points'
import {
  matchesTypeFilter,
  normalizePointType,
  TYPE_FILTERS,
  type PointType,
  type TypeFilter,
} from '@/lib/point-type'

export interface ResolvedPoint {
  _id: string
  cityId: string
  cityName: string
  cityType: string
  neighborhoodId: string | null
  neighborhoodName: string | null
  extraLabel: string | null
  displayName: string
  vip: boolean
  type: PointType
  active: boolean
  googleMapUrl: string
  lat: number | null
  lng: number | null
}

export async function resolvePoints(): Promise<ResolvedPoint[]> {
  const [points, citiesById, neighborhoodsById] = await Promise.all([
    getPlaces(),
    getCitiesById(),
    getNeighborhoodsById(),
  ])

  // Legacy free-text (name/location/neighborhood) is intentionally NOT
  // returned: the display name is derived, never stored.
  return points.map((p: any) => {
    const city = p.cityId ? citiesById.get(String(p.cityId)) : null
    const cityName = city?.name || 'مدن أخرى'
    const cityType = city?.type || 'مدينة'
    const neighborhoodName = p.neighborhoodId
      ? neighborhoodsById.get(String(p.neighborhoodId))?.name ?? null
      : null
    const extraLabel = p.extraLabel ?? null
    return {
      _id: p._id.toString(),
      cityId: p.cityId?.toString() ?? '',
      cityName,
      cityType,
      neighborhoodId: p.neighborhoodId ? String(p.neighborhoodId) : null,
      neighborhoodName,
      extraLabel,
      displayName: composeDisplayName(cityName, cityType, neighborhoodName, extraLabel),
      vip: p.vip,
      type: normalizePointType(p.type),
      active: p.active !== false,
      googleMapUrl: p.googleMapUrl,
      lat: p.lat ?? null,
      lng: p.lng ?? null,
    }
  })
}

/** The `q` and `vip` filters, unchanged from before `type` existed. */
export function applyBaseFilters(
  points: ResolvedPoint[],
  { q, vip }: { q: string | null; vip: string | null },
): ResolvedPoint[] {
  return points.filter((p) => {
    if (vip === 'true' && !p.vip) return false
    if (q) {
      const needle = q.toLowerCase()
      const haystack = [p.displayName, p.cityName, p.neighborhoodName, p.extraLabel]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      if (!haystack.includes(needle)) return false
    }
    return true
  })
}

/** `?type=` values: the public filters plus 'both' (exactly the combined points). */
export const ALLOWED_TYPE_PARAMS: readonly string[] = [...TYPE_FILTERS, 'both']

/**
 * Parses `?type=`. Missing or empty means no filter. Returns null for a value
 * the API does not accept, so the route can answer 400.
 */
export function parseTypeParam(value: string | null): TypeFilter | 'both' | null {
  if (value === null || value === '') return 'all'
  return ALLOWED_TYPE_PARAMS.includes(value) ? (value as TypeFilter | 'both') : null
}

export function applyTypeFilter(points: ResolvedPoint[], filter: TypeFilter | 'both'): ResolvedPoint[] {
  return filter === 'all' ? points : points.filter((p) => matchesTypeFilter(p.type, filter))
}
