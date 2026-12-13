/*
 * scripts/migrate-point-type.ts
 * Adds `type` (sale_point | car_wash | both) to every sales point.
 *
 *   up      backfill every point without a type (or with null) to sale_point,
 *           then install a collection validator so `type` is required and
 *           limited to the allowed values (MongoDB's NOT NULL + CHECK).
 *   down    remove the validator (restoring any previous one) and $unset
 *           `type`. Refuses while car washes exist unless --force, because
 *           that information would be lost.
 *   status  show the type distribution and whether the validator is on.
 *
 * Flags: --dry-run (report only, change nothing), --force (down only),
 *        --no-validator (up: backfill only).
 *
 * Run:  npx tsx scripts/migrate-point-type.ts [up|down|status] [flags]
 * (reads MONGODB_URI / MONGODB_DB from the env, falling back to .env.local)
 *
 * Safe to re-run: `up` only touches documents that still lack a type, and does
 * not change updatedAt (a backfill is not a user edit).
 */
import { MongoClient, type Db, type Document } from 'mongodb'
import fs from 'fs'
import { POINT_TYPES } from '../lib/point-type'

const COLLECTION = 'sales_points'
const MIGRATION_ID = 'point-type'

const args = process.argv.slice(2)
const command = (args.find((a) => !a.startsWith('--')) || 'up') as 'up' | 'down' | 'status'
const dryRun = args.includes('--dry-run')
const force = args.includes('--force')
const withValidator = !args.includes('--no-validator')

// ---- env resolution (mirrors scripts/add-city-type-field.ts) ----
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

const TYPE_RULE = {
  $jsonSchema: {
    bsonType: 'object',
    required: ['type'],
    properties: { type: { enum: [...POINT_TYPES] } },
  },
}

const missingFilter = { $or: [{ type: { $exists: false } }, { type: null }] }
const invalidFilter = { type: { $exists: true, $nin: [...POINT_TYPES, null] } }

async function collectionOptions(db: Db): Promise<Document> {
  const info = await db.listCollections({ name: COLLECTION }).next()
  if (!info) throw new Error(`Collection "${COLLECTION}" does not exist in database "${db.databaseName}".`)
  return (info as Document).options ?? {}
}

async function distribution(db: Db) {
  const rows = await db
    .collection(COLLECTION)
    .aggregate([{ $group: { _id: { $ifNull: ['$type', '(missing)'] }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }])
    .toArray()
  return Object.fromEntries(rows.map((r) => [String(r._id), r.count as number]))
}

async function up(db: Db) {
  const points = db.collection(COLLECTION)
  const migrations = db.collection<Document>('migrations')

  const invalid = await points.find(invalidFilter, { projection: { type: 1 } }).limit(20).toArray()
  if (invalid.length > 0) {
    console.error('Found sales points with an unknown type. Fix these first:')
    for (const d of invalid) console.error(`  ${d._id}: ${JSON.stringify(d.type)}`)
    process.exit(1)
  }

  const missing = await points.countDocuments(missingFilter)
  console.log(`Points without a type: ${missing}`)
  if (dryRun) {
    console.log('[dry-run] would set them to "sale_point"' + (withValidator ? ' and install the validator.' : '.'))
    return
  }

  if (missing > 0) {
    const res = await points.updateMany(missingFilter, { $set: { type: 'sale_point' } })
    console.log(`Backfilled ${res.modifiedCount} points to "sale_point".`)
  }

  const record = await migrations.findOne({ _id: MIGRATION_ID } as Document)
  let validator = Boolean(record?.validator)
  let previous = record?.previous ?? null

  if (withValidator && !validator) {
    const options = await collectionOptions(db)
    previous = {
      validator: options.validator ?? null,
      validationLevel: options.validationLevel ?? null,
      validationAction: options.validationAction ?? null,
    }
    const hasExisting = options.validator && Object.keys(options.validator).length > 0
    try {
      await db.command({
        collMod: COLLECTION,
        validator: hasExisting ? { $and: [options.validator, TYPE_RULE] } : TYPE_RULE,
        validationLevel: 'strict',
        validationAction: 'error',
      })
      validator = true
      console.log('Installed the collection validator (type required, allowed values only).')
    } catch (error) {
      // The data is migrated either way; the app also validates on every write.
      console.warn(`Could not install the validator: ${(error as Error).message}`)
      console.warn('The backfill is done. Re-run with a user allowed to run collMod to add it.')
    }
  }

  await migrations.updateOne(
    { _id: MIGRATION_ID } as Document,
    { $set: { appliedAt: new Date(), validator, previous }, $setOnInsert: { firstAppliedAt: new Date() } },
    { upsert: true },
  )
  await verify(db)
}

async function down(db: Db) {
  const points = db.collection(COLLECTION)
  const migrations = db.collection<Document>('migrations')
  const nonDefault = await points.countDocuments({ type: { $in: ['car_wash', 'both'] } })
  if (nonDefault > 0 && !force) {
    console.error(
      `${nonDefault} points are car washes or both. Rolling back would turn them into sales points.\n` +
        'Re-run with --force to roll back anyway.',
    )
    process.exit(1)
  }
  if (dryRun) {
    console.log(`[dry-run] would remove the validator and unset type on ${await points.countDocuments({ type: { $exists: true } })} points.`)
    return
  }

  const record = await migrations.findOne({ _id: MIGRATION_ID } as Document)
  if (record?.validator) {
    const prev = record.previous ?? {}
    await db.command({
      collMod: COLLECTION,
      validator: prev.validator ?? {},
      validationLevel: prev.validationLevel ?? 'strict',
      validationAction: prev.validationAction ?? 'error',
    })
    console.log(prev.validator ? 'Restored the previous validator.' : 'Removed the validator.')
  }
  const res = await points.updateMany({ type: { $exists: true } }, { $unset: { type: '' } })
  console.log(`Removed type from ${res.modifiedCount} points.`)
  await migrations.deleteOne({ _id: MIGRATION_ID } as Document)
  console.log('Distribution now:', await distribution(db))
}

async function verify(db: Db) {
  const missing = await db.collection(COLLECTION).countDocuments(missingFilter)
  console.log('Type distribution:', await distribution(db))
  if (missing > 0) {
    console.error(`${missing} points still have no type.`)
    process.exit(1)
  }
  console.log('All points have a type.')
}

async function status(db: Db) {
  const options = await collectionOptions(db)
  const record = await db.collection<Document>('migrations').findOne({ _id: MIGRATION_ID } as Document)
  console.log('Type distribution:', await distribution(db))
  console.log('Validator installed:', Boolean(record?.validator), options.validator ? '(collection has a validator)' : '')
  console.log('Migration record:', record ? `applied ${record.appliedAt?.toISOString?.() ?? record.appliedAt}` : 'none')
}

async function main() {
  const client = new MongoClient(uri)
  await client.connect()
  try {
    const db = client.db(dbName)
    console.log(`${command}${dryRun ? ' (dry run)' : ''} on ${db.databaseName}.${COLLECTION}`)
    if (command === 'up') await up(db)
    else if (command === 'down') await down(db)
    else if (command === 'status') await status(db)
    else throw new Error(`Unknown command "${command}". Use up, down or status.`)
  } finally {
    await client.close()
  }
}

main().catch((err) => {
  console.error('Migration failed:', err)
  process.exit(1)
})
