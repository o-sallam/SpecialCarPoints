import { NextRequest, NextResponse } from 'next/server'
import { applyBaseFilters, resolvePoints } from '@/lib/data/point-list'
import { countByType } from '@/lib/point-type'

/*
 * GET /api/sales-points/counts?q=&vip=
 * Counts per type for the same q/vip filters as GET /api/sales-points, so a
 * filter UI can show them next to each option:
 *   { all, sale_point (incl. both), car_wash (incl. both),
 *     exact: { sale_point, car_wash, both } }
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const base = applyBaseFilters(await resolvePoints(), {
      q: searchParams.get('q'),
      vip: searchParams.get('vip'),
    })
    return NextResponse.json(countByType(base))
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
