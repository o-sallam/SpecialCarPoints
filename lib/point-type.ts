/*
 * lib/point-type.ts
 * What a point is: a sales point, a car wash, or both. Pure module (no DB, no
 * React), shared by the API, the admin and the public page.
 *
 * Stored as `type` on sales_points. Documents written before the field existed
 * have no `type`; they read as 'sale_point' everywhere (see normalizePointType),
 * and scripts/migrate-point-type.ts backfills them in the database.
 */

export const POINT_TYPES = ['sale_point', 'car_wash', 'both'] as const
export type PointType = (typeof POINT_TYPES)[number]
export const DEFAULT_POINT_TYPE: PointType = 'sale_point'

/** Values accepted by the `?type=` filter. Missing or 'all' means no filter. */
export const TYPE_FILTERS = ['all', 'sale_point', 'car_wash'] as const
export type TypeFilter = (typeof TYPE_FILTERS)[number]

/** Admin labels for the type itself. */
export const POINT_TYPE_LABELS: Record<PointType, string> = {
  sale_point: 'نقطة بيع',
  car_wash: 'مغسلة',
  both: 'الاثنين',
}

export function isPointType(value: unknown): value is PointType {
  return typeof value === 'string' && (POINT_TYPES as readonly string[]).includes(value)
}

/** Read-time default: a missing, null or unknown value is a sales point. */
export function normalizePointType(value: unknown): PointType {
  return isPointType(value) ? value : DEFAULT_POINT_TYPE
}

export function isSalePoint(type: PointType): boolean {
  return type === 'sale_point' || type === 'both'
}

export function isCarWash(type: PointType): boolean {
  return type === 'car_wash' || type === 'both'
}

/**
 * Filter rule: 'sale_point' matches sale_point + both, 'car_wash' matches
 * car_wash + both, 'all' matches everything.
 */
export function matchesTypeFilter(type: PointType, filter: TypeFilter | PointType): boolean {
  if (filter === 'all') return true
  if (filter === 'sale_point') return isSalePoint(type)
  if (filter === 'car_wash') return isCarWash(type)
  return type === 'both'
}

export interface TypeCounts {
  /** every point, counted once */
  all: number
  /** points the 'sale_point' filter returns (sale_point + both) */
  sale_point: number
  /** points the 'car_wash' filter returns (car_wash + both) */
  car_wash: number
  /** exact stored values */
  exact: Record<PointType, number>
}

export function countByType(items: { type: PointType }[]): TypeCounts {
  const exact: Record<PointType, number> = { sale_point: 0, car_wash: 0, both: 0 }
  for (const item of items) exact[item.type]++
  return {
    all: items.length,
    sale_point: exact.sale_point + exact.both,
    car_wash: exact.car_wash + exact.both,
    exact,
  }
}
