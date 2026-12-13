import { revalidateTag } from 'next/cache'
import { BSON, Db, Document } from 'mongodb'
import { DEFAULT_POINT_TYPE, isPointType, POINT_TYPES } from '@/lib/point-type'

/*
 * Full-database backup and restore, used by app/api/backup/route.ts.
 *
 * A backup is one JSON file: a small header plus every app collection as an
 * array of documents. Values use relaxed MongoDB Extended JSON: ObjectIds are
 * {"$oid": ...}, Dates are {"$date": ...}, and numbers are plain JSON numbers.
 * The driver already stores integer-valued JS numbers as int32, so this
 * round-trips the app's data exactly. _ids are kept, so cross-collection
 * references (sales_points.cityId -> cities._id) stay valid after a restore.
 */

export const BACKUP_FORMAT = 'special-car-backup'
export const BACKUP_VERSION = 1
export const BACKUP_COLLECTIONS = ['cities', 'neighborhoods', 'sales_points', 'settings'] as const

/** Cache tags from lib/data/* (unstable_cache). Restores bypass the write helpers, so bust them here. */
const CACHE_TAGS = ['cities', 'neighborhoods', 'places'] as const

export type BackupCollectionName = (typeof BACKUP_COLLECTIONS)[number]
export type BackupData = Record<BackupCollectionName, Document[]>

/** Raised for problems the caller can show to the admin (bad file, failed restore). */
export class BackupError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function readAllCollections(db: Db): Promise<BackupData> {
  const data = {} as BackupData
  for (const name of BACKUP_COLLECTIONS) {
    data[name] = await db.collection(name).find({}).sort({ _id: 1 }).toArray()
  }
  return data
}

export async function exportBackup(db: Db): Promise<string> {
  const collections = await readAllCollections(db)
  return BSON.EJSON.stringify(
    {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      collections,
    },
    undefined,
    2,
    { relaxed: true },
  )
}

/** Parses and validates a backup file. Throws BackupError if it is not usable. */
export function parseBackup(text: string): BackupData {
  let payload: unknown
  try {
    payload = BSON.EJSON.parse(text)
  } catch {
    throw new BackupError('The file is not valid JSON.')
  }

  if (!isRecord(payload) || payload.format !== BACKUP_FORMAT) {
    throw new BackupError('The file is not a Special Car backup.')
  }
  if (payload.version !== BACKUP_VERSION) {
    throw new BackupError(`Unsupported backup version: ${String(payload.version)}.`)
  }

  const collections = payload.collections
  if (!isRecord(collections)) {
    throw new BackupError('The backup does not contain any collections.')
  }

  const unexpected = Object.keys(collections).filter(
    (key) => !(BACKUP_COLLECTIONS as readonly string[]).includes(key),
  )
  if (unexpected.length > 0) {
    throw new BackupError(`Unexpected collections in backup: ${unexpected.join(', ')}.`)
  }

  const data = {} as BackupData
  for (const name of BACKUP_COLLECTIONS) {
    const docs = collections[name]
    if (!Array.isArray(docs)) {
      throw new BackupError(`The backup is missing the "${name}" collection.`)
    }
    for (const doc of docs) {
      if (!isRecord(doc) || doc._id === undefined) {
        throw new BackupError(`Every document in "${name}" must have an _id.`)
      }
    }
    data[name] = docs as Document[]
  }

  // Backups made before points had a type are restored as sales points, so
  // restored data passes the collection validator and reads the same as before.
  for (const doc of data.sales_points) {
    if (doc.type === undefined || doc.type === null) doc.type = DEFAULT_POINT_TYPE
    else if (!isPointType(doc.type)) {
      throw new BackupError(
        `A sales point has an unknown type "${String(doc.type)}". Allowed: ${POINT_TYPES.join(', ')}.`,
      )
    }
  }

  // An empty sales_points collection makes the app reseed from data.json on
  // its next cold start, so a backup without sales points is almost certainly
  // a mistake. Refuse it.
  if (data.sales_points.length === 0) {
    throw new BackupError('The backup contains no sales points, so it was not restored.')
  }

  return data
}

async function replaceAll(db: Db, data: BackupData) {
  // deleteMany + insertMany keeps each collection (and its unique indexes)
  // in place. Creating a new collection and renaming it would drop them.
  for (const name of BACKUP_COLLECTIONS) {
    const collection = db.collection(name)
    await collection.deleteMany({})
    if (data[name].length > 0) {
      await collection.insertMany(data[name], { ordered: true })
    }
  }
}

/**
 * Replaces all backed-up collections with the given data. If any write fails,
 * the previous contents are written back from a snapshot taken first.
 * Returns the number of documents restored per collection.
 */
export async function restoreBackup(db: Db, data: BackupData): Promise<Record<BackupCollectionName, number>> {
  const previous = await readAllCollections(db)

  try {
    await replaceAll(db, data)
  } catch (error) {
    try {
      await replaceAll(db, previous)
    } catch {
      throw new BackupError(
        'Restore failed, and the previous data could not be put back. Restore a backup file to recover.',
      )
    }
    const reason = error instanceof Error ? error.message : 'unknown error'
    throw new BackupError(`Restore failed; the previous data was kept. (${reason})`)
  } finally {
    // Runs on success and on rollback: a read during the swap could have cached
    // a partial state. Bust the caches the same way the normal write helpers do.
    for (const tag of CACHE_TAGS) revalidateTag(tag)
  }

  const counts = {} as Record<BackupCollectionName, number>
  for (const name of BACKUP_COLLECTIONS) {
    counts[name] = data[name].length
  }
  return counts
}
