/*
 * scripts/seed-car-washes.ts
 * Adds the first car washes (type 'car_wash'). Safe to run any number of
 * times: a car wash is skipped when a point with the same phone number, or
 * within 30m of the same coordinates, already exists.
 *
 *   npx tsx scripts/seed-car-washes.ts [--dry-run] [--create-missing-cities] [--mark-nearby-as-both]
 *   (reads MONGODB_URI / MONGODB_DB from the env, falling back to .env.local)
 *
 * --mark-nearby-as-both: when the point found within 30m is a sale point, it is
 * the same place, so it becomes type 'both' (and gets the phone if it has
 * none) instead of being skipped. Without the flag such car washes are skipped
 * and reported, and existing points are never changed.
 *
 * Requires scripts/migrate-point-type.ts to have run (every point has a type).
 *
 * Mapping onto the existing model (lib/types.ts SalesPoint):
 *   city / district  → cityId / neighborhoodId (looked up with Arabic
 *                      normalization; a missing district is created under its
 *                      city; cities must exist unless --create-missing-cities)
 *   phone            → socialLinks.whatsapp, E.164 (the model's phone-number field)
 *   maps_url         → googleMapUrl (search-by-coordinates URL when missing)
 *   tier 'regular'   → vip: false
 * Not stored (no such field): name_ar, name_en, address, plus_code, hours, website.
 */
import { MongoClient, ObjectId, type Db, type Document } from 'mongodb'
import fs from 'fs'

interface CarWash {
  name_ar: string
  city: string
  district: string
  lat: number
  lng: number
  phone: string
  tier: 'regular' | 'vip'
  maps_url: string | null
}

const CAR_WASHES: CarWash[] = [
  {
    name_ar: 'عزو لغسيل السيارات',
    city: 'الرياض',
    district: 'النسيم الشرقي',
    lat: 24.7380986,
    lng: 46.8324386,
    phone: '+966552418148',
    tier: 'regular',
    maps_url: 'https://www.google.com/maps?ftid=0x3e2fab50bdc9504d:0xeb615e4c852d097c',
  },
  {
    name_ar: 'مركز الشمري لخدمات السيارات',
    city: 'الرياض',
    district: 'النسيم الغربي',
    lat: 24.7201875,
    lng: 46.8305625,
    phone: '+966562568921',
    tier: 'regular',
    maps_url: 'https://www.google.com/maps?ftid=0x3e2fa90a6351c619:0x67e8b538ae2e3d70',
  },
  {
    name_ar: 'مغسلة ديلي واش للسيارات',
    city: 'جدة',
    district: 'النسيم',
    lat: 21.5199375,
    lng: 39.2261875,
    phone: '+966552472576',
    tier: 'regular',
    maps_url: 'https://www.google.com/maps?ftid=0x15c3cfc653df1e37:0x91e1de8832a950',
  },
]

const DUPLICATE_RADIUS_M = 30

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const createMissingCities = args.includes('--create-missing-cities')
const markNearbyAsBoth = args.includes('--mark-nearby-as-both')

// ---- env resolution (mirrors scripts/migrate-point-type.ts) ----
let uri = process.env.MONGODB_URI || ''
const dbName = process.env.MONGODB_DB || 'special_car'
if (!uri && fs.existsSync('.env.local')) {
  const m = fs.readFileSync('.env.local', 'utf8').match(/^MONGODB_URI=(.*)$/m)
  if (m) uri = m[1].trim()
}
if (!uri) {
  console.error('MONGODB_URI not set (and no .env.local found). Aborting.')
  process.exit(1)
}

/**
 * Arabic name key: drop diacritics and tatweel, unify أ/إ/آ/ٱ → ا and ة → ه,
 * drop the article ال from each word, collapse spaces, and drop a leading
 * place word (حي / مدينة / محافظة / منطقة).
 */
export function arabicKey(value: string): string {
  const words = value
    .normalize('NFKC')
    .replace(/[ً-ٰٟ]/g, '')
    .replace(/ـ/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.startsWith('ال') && w.length > 3 ? w.slice(2) : w))
  if (words.length > 1 && ['حي', 'مدينه', 'محافظه', 'منطقه'].includes(words[0])) words.shift()
  return words.join(' ')
}

/** Saudi numbers to E.164 (+9665XXXXXXXX); other inputs keep their digits with a +. */
export function toE164(value: string): string | null {
  let digits = (value || '').replace(/\D/g, '')
  if (!digits) return null
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (digits.startsWith('05') && digits.length === 10) digits = '966' + digits.slice(1)
  else if (digits.startsWith('5') && digits.length === 9) digits = '966' + digits
  return digits.length >= 8 ? `+${digits}` : null
}

function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(bLat - aLat)
  const dLng = rad(bLng - aLng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

const searchUrl = (lat: number, lng: number) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`

async function findCity(db: Db, name: string): Promise<ObjectId | null> {
  const key = arabicKey(name)
  const matches = (await db.collection('cities').find({}, { projection: { name: 1 } }).toArray()).filter(
    (c) => arabicKey(String(c.name)) === key,
  )
  if (matches.length > 1) {
    throw new Error(`City "${name}" matches ${matches.length} cities (${matches.map((c) => c.name).join(', ')}). Resolve the duplicate first.`)
  }
  if (matches.length === 1) return matches[0]._id as ObjectId
  if (!createMissingCities) return null
  if (dryRun) return new ObjectId() // placeholder for the report
  const now = new Date()
  const res = await db.collection('cities').insertOne({ name: name.trim(), type: 'مدينة', createdAt: now, updatedAt: now })
  console.log(`  created city "${name}"`)
  return res.insertedId
}

async function findOrCreateDistrict(db: Db, cityId: ObjectId, name: string): Promise<{ id: ObjectId; created: boolean }> {
  const key = arabicKey(name)
  const matches = (
    await db.collection('neighborhoods').find({ cityId }, { projection: { name: 1 } }).sort({ _id: 1 }).toArray()
  ).filter((n) => arabicKey(String(n.name)) === key)
  if (matches.length > 1) console.warn(`  note: "${name}" matches ${matches.length} districts in this city; using the oldest.`)
  if (matches.length > 0) return { id: matches[0]._id as ObjectId, created: false }
  if (dryRun) return { id: new ObjectId(), created: true }
  const now = new Date()
  const res = await db.collection('neighborhoods').insertOne({ name: name.trim(), cityId, createdAt: now, updatedAt: now })
  return { id: res.insertedId, created: true }
}

interface Duplicate {
  point: Document
  reason: string
  /** matched by distance only (not by phone) */
  nearby: boolean
}

/** An existing point with the same phone, or within 30m (phone matches win). */
function findDuplicate(existing: Document[], wash: CarWash, phone: string): Duplicate | null {
  for (const p of existing) {
    const theirPhone = toE164(String(p.socialLinks?.whatsapp ?? ''))
    if (theirPhone && theirPhone === phone) return { point: p, reason: `same phone as point ${p._id}`, nearby: false }
  }
  for (const p of existing) {
    if (typeof p.lat === 'number' && typeof p.lng === 'number') {
      const d = distanceMeters(wash.lat, wash.lng, p.lat, p.lng)
      if (d <= DUPLICATE_RADIUS_M) {
        return { point: p, reason: `${Math.round(d)}m from point ${p._id} (type ${p.type})`, nearby: true }
      }
    }
  }
  return null
}

async function main() {
  const client = new MongoClient(uri)
  await client.connect()
  try {
    const db = client.db(dbName)
    const points = db.collection('sales_points')
    console.log(`seed car washes${dryRun ? ' (dry run)' : ''} on ${db.databaseName}`)

    const untyped = await points.countDocuments({ $or: [{ type: { $exists: false } }, { type: null }] })
    if (untyped > 0) {
      console.error(`${untyped} points have no type yet. Run scripts/migrate-point-type.ts up first.`)
      process.exit(1)
    }

    // Validate everything before writing anything.
    const cityIds = new Map<string, ObjectId>()
    for (const city of new Set(CAR_WASHES.map((w) => w.city))) {
      const id = await findCity(db, city)
      if (!id) {
        const names = (await db.collection('cities').find({}, { projection: { name: 1 } }).toArray()).map((c) => c.name)
        console.error(`City "${city}" was not found. Existing cities: ${names.join('، ') || '(none)'}.`)
        console.error('Fix the name, or re-run with --create-missing-cities to add it.')
        process.exit(1)
      }
      cityIds.set(city, id)
    }

    const existing = await points
      .find({}, { projection: { lat: 1, lng: 1, type: 1, 'socialLinks.whatsapp': 1 } })
      .toArray()
    let added = 0
    let skipped = 0
    let marked = 0

    for (const wash of CAR_WASHES) {
      const phone = toE164(wash.phone)
      if (!phone) throw new Error(`Invalid phone for ${wash.name_ar}: ${wash.phone}`)

      const duplicate = findDuplicate(existing, wash, phone)
      if (duplicate && markNearbyAsBoth && duplicate.nearby && duplicate.point.type === 'sale_point') {
        const set: Document = { type: 'both', updatedAt: new Date() }
        if (!duplicate.point.socialLinks?.whatsapp) set['socialLinks.whatsapp'] = phone
        if (dryRun) {
          console.log(`~ would mark point ${duplicate.point._id} as both for ${wash.name_ar} (${duplicate.reason})`)
        } else {
          await points.updateOne({ _id: duplicate.point._id, type: 'sale_point' }, { $set: set })
          duplicate.point.type = 'both'
          console.log(`~ marked point ${duplicate.point._id} as both for ${wash.name_ar} (${duplicate.reason})`)
        }
        marked++
        continue
      }
      if (duplicate) {
        console.log(`- skip ${wash.name_ar}: ${duplicate.reason}`)
        if (duplicate.nearby && duplicate.point.type === 'sale_point') {
          console.log('  (a sale point at the same place: re-run with --mark-nearby-as-both to make it "both")')
        }
        skipped++
        continue
      }

      const cityId = cityIds.get(wash.city)!
      const district = await findOrCreateDistrict(db, cityId, wash.district)
      const now = new Date()
      // Same shape as POST /api/sales-points.
      const doc = {
        cityId,
        neighborhoodId: district.id,
        extraLabel: null,
        googleMapUrl: wash.maps_url || searchUrl(wash.lat, wash.lng),
        vip: wash.tier === 'vip',
        type: 'car_wash' as const,
        active: true,
        lat: wash.lat,
        lng: wash.lng,
        socialLinks: { x: '', facebook: '', whatsapp: phone, linkedin: '', email: '', messenger: '', snapchat: '' },
        legacyId: null,
        createdAt: now,
        updatedAt: now,
      }
      if (dryRun) {
        console.log(`+ would add ${wash.name_ar} (${wash.city} / ${wash.district}${district.created ? ', new district' : ''})`)
      } else {
        const res = await points.insertOne(doc)
        existing.push({ _id: res.insertedId, lat: doc.lat, lng: doc.lng, type: doc.type, socialLinks: doc.socialLinks })
        console.log(`+ added ${wash.name_ar} → ${res.insertedId} (${wash.city} / ${wash.district}${district.created ? ', created the district' : ''})`)
      }
      added++
    }

    const byType = await points.aggregate([{ $group: { _id: '$type', n: { $sum: 1 } } }, { $sort: { _id: 1 } }]).toArray()
    console.log(`${dryRun ? 'Would add' : 'Added'} ${added}, ${dryRun ? 'would mark' : 'marked'} ${marked} as both, skipped ${skipped}.`)
    console.log('Points by type:', Object.fromEntries(byType.map((r) => [r._id, r.n])))
    if (!dryRun && added + marked > 0) {
      console.log('The public list refreshes within about a minute (60s cache), or at once after any admin edit.')
    }
  } finally {
    await client.close()
  }
}

main().catch((err) => {
  console.error('Seeding failed:', err)
  process.exit(1)
})
