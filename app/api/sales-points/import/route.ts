import { NextRequest, NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import { ObjectId } from 'mongodb'
import { z } from 'zod'
import { connectToDatabase } from '@/lib/mongodb'
import { getSession } from '@/lib/session'
import { salesPointSchema } from '@/lib/validators'
import { buildPointDoc } from '@/lib/data/point-doc'
import { arabicKey } from '@/lib/arabic-key'
import {
  isNewId,
  MAX_POINTS_PER_IMPORT,
  parsePointObject,
  type CityOption,
  type NeighborhoodOption,
  type PointCheck,
} from '@/lib/point-json'

const bodySchema = z.object({
  points: z.array(z.unknown()).min(1).max(MAX_POINTS_PER_IMPORT),
  createNeighborhoods: z.boolean().optional(),
  createCities: z.boolean().optional(),
})

type OkCheck = Extract<PointCheck, { ok: true }>

/*
 * POST /api/sales-points/import  (admin)
 *   { points: [...], createNeighborhoods?: boolean, createCities?: boolean }
 * Creates several points from the JSON format of lib/point-json.ts (city and
 * neighborhood by name). All or nothing: if any point is invalid nothing is
 * written and the errors come back per point ({ index, errors }). With the
 * options on, missing cities (type مدينة) and districts are created first,
 * once each, however many points use them.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session.isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = bodySchema.parse(await request.json())
    const opts = { createNeighborhoods: !!body.createNeighborhoods, createCities: !!body.createCities }
    const { db } = await connectToDatabase()

    // Fresh lists, not the 60 s cache, so a district added a moment ago matches.
    const cities: CityOption[] = (
      await db.collection('cities').find({}, { projection: { name: 1 } }).toArray()
    ).map((c) => ({ _id: String(c._id), name: String(c.name) }))
    const neighborhoods: NeighborhoodOption[] = (
      await db.collection('neighborhoods').find({}, { projection: { name: 1, cityId: 1 } }).toArray()
    ).map((n) => ({ _id: String(n._id), name: String(n.name), cityId: String(n.cityId) }))

    const checks = body.points.map((p) => parsePointObject(p, cities, neighborhoods, opts))
    const invalid = checks
      .map((c, index) => ({ index, errors: c.ok ? [] : c.errors }))
      .filter((x) => x.errors.length > 0)
    if (invalid.length) {
      return NextResponse.json({ error: 'Invalid points', items: invalid }, { status: 400 })
    }
    const ok = checks as OkCheck[]

    // Same schema as POST /api/sales-points, before anything is written. New
    // places still have placeholder ids, so a dummy id stands in for them.
    const dummy = new ObjectId().toHexString()
    for (const [index, c] of ok.entries()) {
      const r = salesPointSchema.safeParse({
        ...c.values,
        cityId: isNewId(c.values.cityId) ? dummy : c.values.cityId,
        neighborhoodId: isNewId(c.values.neighborhoodId) ? dummy : c.values.neighborhoodId,
      })
      if (!r.success) {
        const errors = r.error.errors.map((e) => `${e.path.join('.')}: ${e.message}`)
        return NextResponse.json({ error: 'Invalid points', items: [{ index, errors }] }, { status: 400 })
      }
    }

    const now = new Date()

    // 1. New cities, once per name.
    const cityIdByPlaceholder = new Map<string, string>()
    const newCities: string[] = []
    for (const c of ok) {
      if (!isNewId(c.values.cityId) || cityIdByPlaceholder.has(c.values.cityId)) continue
      cityIdByPlaceholder.set(c.values.cityId, '')
      newCities.push(c.creates.city!)
    }
    if (newCities.length) {
      const res = await db
        .collection('cities')
        .insertMany(newCities.map((name) => ({ name, type: 'مدينة', createdAt: now, updatedAt: now })))
      ;[...cityIdByPlaceholder.keys()].forEach((key, i) => cityIdByPlaceholder.set(key, String(res.insertedIds[i])))
    }
    const finalCityId = (c: OkCheck) =>
      isNewId(c.values.cityId) ? cityIdByPlaceholder.get(c.values.cityId)! : c.values.cityId

    // 2. New districts, once per (city, name).
    const nbKey = (c: OkCheck) => `${finalCityId(c)}|${arabicKey(c.creates.neighborhood!.name)}`
    const nbIdByKey = new Map<string, string>()
    const newNeighborhoods: { name: string; cityId: string; city: string }[] = []
    for (const c of ok) {
      if (!c.creates.neighborhood || nbIdByKey.has(nbKey(c))) continue
      nbIdByKey.set(nbKey(c), '')
      newNeighborhoods.push({ name: c.creates.neighborhood.name, cityId: finalCityId(c), city: c.creates.neighborhood.city })
    }
    if (newNeighborhoods.length) {
      const res = await db.collection('neighborhoods').insertMany(
        newNeighborhoods.map((n) => ({ name: n.name, cityId: new ObjectId(n.cityId), createdAt: now, updatedAt: now })),
      )
      ;[...nbIdByKey.keys()].forEach((key, i) => nbIdByKey.set(key, String(res.insertedIds[i])))
    }

    // 3. The points.
    const docs = ok.map((c) => {
      const data = salesPointSchema.parse({
        ...c.values,
        cityId: finalCityId(c),
        neighborhoodId: c.creates.neighborhood ? nbIdByKey.get(nbKey(c))! : c.values.neighborhoodId,
      })
      return buildPointDoc(data, now)
    })
    const res = await db.collection('sales_points').insertMany(docs)

    revalidateTag('places')
    if (newCities.length) revalidateTag('cities')
    if (newNeighborhoods.length) revalidateTag('neighborhoods')

    return NextResponse.json(
      {
        created: docs.length,
        ids: Object.values(res.insertedIds).map(String),
        newCities,
        newNeighborhoods: newNeighborhoods.map(({ name, city }) => ({ name, city })),
      },
      { status: 201 },
    )
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid input', details: error.errors }, { status: 400 })
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
