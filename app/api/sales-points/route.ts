import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import { revalidateTag } from 'next/cache'
import { connectToDatabase } from '@/lib/mongodb'
import { getCitiesById } from '@/lib/data/cities'
import { getNeighborhoodsById } from '@/lib/data/neighborhoods'
import {
  ALLOWED_TYPE_PARAMS,
  applyBaseFilters,
  applyTypeFilter,
  parseTypeParam,
  resolvePoints,
} from '@/lib/data/point-list'
import { getSession } from '@/lib/session'
import { bulkTypeSchema, salesPointSchema } from '@/lib/validators'
import { DEFAULT_POINT_TYPE } from '@/lib/point-type'
import { z } from 'zod'

/*
 * GET /api/sales-points
 *   ?q=      text search (unchanged)
 *   ?vip=    'true' keeps VIP points only (unchanged)
 *   ?type=   optional: sale_point (sale_point + both), car_wash (car_wash +
 *            both), both (exactly both) or all. Missing = everything, so old
 *            clients get the same array as before, now with a `type` field.
 * Counts per type for the same q/vip filters: GET /api/sales-points/counts.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const typeFilter = parseTypeParam(searchParams.get('type'))
    if (typeFilter === null) {
      return NextResponse.json(
        { error: 'Invalid type', allowed: ALLOWED_TYPE_PARAMS },
        { status: 400 },
      )
    }

    const base = applyBaseFilters(await resolvePoints(), {
      q: searchParams.get('q'),
      vip: searchParams.get('vip'),
    })
    return NextResponse.json(applyTypeFilter(base, typeFilter))
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session.isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    // coerce empty-string optionals to null before validation
    if (body && Object.hasOwn(body, 'neighborhoodId') && body.neighborhoodId === '') {
      body.neighborhoodId = null
    }
    if (body && Object.hasOwn(body, 'extraLabel') && body.extraLabel === '') {
      body.extraLabel = null
    }
    const data = salesPointSchema.parse(body)

    const [citiesById, neighborhoodsById] = await Promise.all([
      getCitiesById(),
      getNeighborhoodsById(),
    ])
    if (!citiesById.has(data.cityId)) {
      return NextResponse.json({ error: 'Invalid cityId' }, { status: 400 })
    }
    if (data.neighborhoodId) {
      const nb = neighborhoodsById.get(data.neighborhoodId)
      if (!nb || String(nb.cityId) !== data.cityId) {
        return NextResponse.json(
          { error: 'Invalid neighborhoodId for this city' },
          { status: 400 },
        )
      }
    }

    const { db } = await connectToDatabase()
    const now = new Date()
    const doc = {
      cityId: new ObjectId(data.cityId),
      neighborhoodId: data.neighborhoodId ? new ObjectId(data.neighborhoodId) : null,
      extraLabel: data.extraLabel ?? null,
      googleMapUrl: data.googleMapUrl,
      vip: data.vip,
      type: data.type ?? DEFAULT_POINT_TYPE,
      active: data.active,
      lat: data.lat,
      lng: data.lng,
      socialLinks: {
        x: data.socialLinks.x || '',
        facebook: data.socialLinks.facebook || '',
        whatsapp: data.socialLinks.whatsapp || '',
        linkedin: data.socialLinks.linkedin || '',
        email: data.socialLinks.email || '',
        messenger: data.socialLinks.messenger || '',
        snapchat: data.socialLinks.snapchat || '',
      },
      legacyId: null,
      createdAt: now,
      updatedAt: now,
    }

    const result = await db.collection('sales_points').insertOne(doc)
    revalidateTag('places')
    return NextResponse.json({ ...doc, _id: result.insertedId }, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid input', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/*
 * PATCH /api/sales-points — admin bulk action: { ids: string[], type }.
 * Sets the type of every listed point. Returns how many matched and changed.
 */
export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session.isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { ids, type } = bulkTypeSchema.parse(await request.json())
    const { db } = await connectToDatabase()
    const result = await db.collection('sales_points').updateMany(
      { _id: { $in: [...new Set(ids)].map((id) => new ObjectId(id)) } },
      { $set: { type, updatedAt: new Date() } },
    )

    revalidateTag('places')
    return NextResponse.json({ success: true, matched: result.matchedCount, modified: result.modifiedCount })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid input', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
