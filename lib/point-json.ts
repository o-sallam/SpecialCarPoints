/*
 * lib/point-json.ts
 * JSON import / export of one point for the admin form. Client-safe (no db).
 *
 * The JSON uses names, not ids: "city" and "neighborhood" are matched against
 * the existing cities / neighborhoods by Arabic-normalised name (ال, أ/إ/آ,
 * ة/ه, tatweel and a leading حي / مدينة are ignored), so a point copied from
 * one place pastes cleanly into another. cityId / neighborhoodId are accepted
 * too. Applying JSON only fills the form; nothing is saved until the admin
 * presses إضافة / تحديث, and the server validates again.
 */

import { arabicKey } from '@/lib/arabic-key'
import { isFiniteInRange, LAT_RANGE, LNG_RANGE } from '@/lib/coordinates'
import {
  DEFAULT_POINT_TYPE,
  isPointType,
  normalizePointType,
  POINT_TYPE_LABELS,
  POINT_TYPES,
  type PointType,
} from '@/lib/point-type'

export const SOCIAL_KEYS = ['x', 'facebook', 'whatsapp', 'linkedin', 'email', 'messenger', 'snapchat'] as const
export type SocialKey = (typeof SOCIAL_KEYS)[number]
export type SocialLinks = Record<SocialKey, string>

/** The values the admin point form edits (and POST / PUT send). */
export interface PointFormValues {
  cityId: string
  neighborhoodId: string | null
  extraLabel: string | null
  googleMapUrl: string
  vip: boolean
  /** sale_point | car_wash | both — required, defaults to sale_point */
  type: PointType
  active: boolean
  lat: number | null
  lng: number | null
  socialLinks: SocialLinks
}

/** One point as JSON, in the key order the template shows. */
export interface PointJson {
  type: PointType
  city: string
  neighborhood: string | null
  extraLabel: string | null
  googleMapUrl: string
  lat: number | null
  lng: number | null
  vip: boolean
  active: boolean
  socialLinks: SocialLinks
}

export interface CityOption {
  _id: string
  name: string
}
export interface NeighborhoodOption {
  _id: string
  name: string
  cityId: string
}

export const emptySocialLinks = (): SocialLinks => ({
  x: '',
  facebook: '',
  whatsapp: '',
  linkedin: '',
  email: '',
  messenger: '',
  snapchat: '',
})

export const emptyFormValues = (): PointFormValues => ({
  cityId: '',
  neighborhoodId: null,
  extraLabel: null,
  googleMapUrl: '',
  vip: false,
  type: DEFAULT_POINT_TYPE,
  active: true,
  lat: null,
  lng: null,
  socialLinks: emptySocialLinks(),
})

/** Google Maps search link for a coordinate (used when googleMapUrl is left empty). */
export const mapsSearchUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`

/** Key reference shown next to the editor. */
export const KEY_GUIDE: { key: string; required: boolean; accepts: string; note: string }[] = [
  { key: 'type', required: true, accepts: POINT_TYPES.join(' | '), note: 'نقطة بيع / مغسلة / الاثنين. إذا حُذف يُستخدم sale_point' },
  { key: 'city', required: true, accepts: 'string', note: 'اسم المدينة كما في «المدن والمناطق» (أو cityId)' },
  { key: 'neighborhood', required: false, accepts: 'string | null', note: 'اسم الحي داخل المدينة (أو neighborhoodId). null = المدينة فقط' },
  { key: 'extraLabel', required: false, accepts: 'string | null', note: 'شارع أو منطقة فرعية، يُستخدم فقط بدون حي' },
  { key: 'googleMapUrl', required: true, accepts: '"https://…"', note: 'إذا تُرك فارغًا مع وجود lat و lng يُنشأ رابط بحث تلقائيًا' },
  { key: 'lat', required: false, accepts: 'number | null', note: 'خط العرض. يُكتب مع lng معًا، أو كلاهما null' },
  { key: 'lng', required: false, accepts: 'number | null', note: 'خط الطول' },
  { key: 'vip', required: false, accepts: 'true | false', note: 'الافتراضي false' },
  { key: 'active', required: false, accepts: 'true | false', note: 'ظاهر للجمهور. الافتراضي true' },
  { key: 'socialLinks', required: false, accepts: '{ "whatsapp": "…", … }', note: `المفاتيح: ${SOCIAL_KEYS.join('، ')}. كلها نصوص، والفارغ ""` },
]

export const formatJson = (value: unknown) => JSON.stringify(value, null, 2)

/** A record from GET /api/sales-points/[id] (ObjectIds arrive as hex strings). */
export interface PointRecord {
  cityId?: string | null
  neighborhoodId?: string | null
  extraLabel?: string | null
  googleMapUrl?: string | null
  vip?: boolean
  type?: string | null
  active?: boolean
  lat?: number | null
  lng?: number | null
  socialLinks?: Partial<SocialLinks> | null
}

/** Map a stored record onto the form's values. */
export function recordToFormValues(record: PointRecord): PointFormValues {
  return {
    cityId: record.cityId || '',
    neighborhoodId: record.neighborhoodId ?? null,
    extraLabel: record.extraLabel ?? null,
    googleMapUrl: record.googleMapUrl || '',
    vip: !!record.vip,
    type: normalizePointType(record.type),
    active: record.active !== false,
    lat: record.lat ?? null,
    lng: record.lng ?? null,
    socialLinks: { ...emptySocialLinks(), ...pickSocial(record.socialLinks) },
  }
}

function pickSocial(links: Partial<SocialLinks> | null | undefined): Partial<SocialLinks> {
  const out: Partial<SocialLinks> = {}
  if (!links) return out
  for (const k of SOCIAL_KEYS) if (typeof links[k] === 'string') out[k] = links[k]
  return out
}

/** Form values → JSON, with the city and neighborhood written as names. */
export function toPointJson(
  values: PointFormValues,
  cities: CityOption[],
  neighborhoods: NeighborhoodOption[],
): PointJson {
  const city = cities.find((c) => c._id === values.cityId)
  const neighborhood = values.neighborhoodId
    ? neighborhoods.find((n) => n._id === values.neighborhoodId)
    : undefined
  return {
    type: values.type,
    city: city?.name ?? '',
    neighborhood: neighborhood?.name ?? null,
    extraLabel: neighborhood ? null : values.extraLabel?.trim() || null,
    googleMapUrl: values.googleMapUrl,
    lat: values.lat,
    lng: values.lng,
    vip: values.vip,
    active: values.active,
    socialLinks: { ...emptySocialLinks(), ...pickSocial(values.socialLinks) },
  }
}

/** A filled-in example that pastes back cleanly into this database. */
export function templateJson(cities: CityOption[], neighborhoods: NeighborhoodOption[]): PointJson {
  const city = cities.find((c) => arabicKey(c.name) === arabicKey('الرياض')) ?? cities[0]
  const neighborhood = city ? neighborhoods.find((n) => n.cityId === city._id) : undefined
  const lat = 24.7136
  const lng = 46.6753
  return {
    type: 'car_wash',
    city: city?.name ?? 'الرياض',
    neighborhood: neighborhood?.name ?? null,
    extraLabel: null,
    googleMapUrl: mapsSearchUrl(lat, lng),
    lat,
    lng,
    vip: false,
    active: true,
    socialLinks: { ...emptySocialLinks(), whatsapp: '+966500000000' },
  }
}

/** What to do with places that do not exist yet. */
export interface ParseOptions {
  /** A district that is not found is marked "to create" instead of an error. */
  createNeighborhoods?: boolean
  /** A city that is not found is marked "to create" (type مدينة) instead of an error. */
  createCities?: boolean
}

/** Places a point needs that do not exist yet; created on apply / import. */
export interface PlacesToCreate {
  city?: string
  neighborhood?: { name: string; city: string }
}

/** Placeholder ids for places that will be created (never sent as real ids). */
export const NEW_ID_PREFIX = 'new:'
export const isNewId = (id: string | null | undefined): id is string =>
  !!id && id.startsWith(NEW_ID_PREFIX)
export const newCityId = (name: string) => `${NEW_ID_PREFIX}city:${arabicKey(name)}`
export const newNeighborhoodId = (cityId: string, name: string) =>
  `${NEW_ID_PREFIX}nb:${cityId}|${arabicKey(name)}`

export type PointCheck =
  | { ok: true; values: PointFormValues; json: PointJson; warnings: string[]; creates: PlacesToCreate }
  | { ok: false; errors: string[]; warnings: string[]; creates: PlacesToCreate }

/** One point parsed from text (kept for the single-point form). */
export type ParseResult = PointCheck

export const MAX_POINTS_PER_IMPORT = 500

/** Points closer than this are flagged as a possible duplicate. */
export const NEARBY_M = 30

export function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const rad = (d: number) => (d * Math.PI) / 180
  const h =
    Math.sin(rad(bLat - aLat) / 2) ** 2 +
    Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(rad(bLng - aLng) / 2) ** 2
  return 2 * 6371000 * Math.asin(Math.sqrt(h))
}

const KNOWN_KEYS = new Set([
  'type', 'city', 'cityId', 'neighborhood', 'district', 'neighborhoodId',
  'extraLabel', 'googleMapUrl', 'lat', 'lng', 'vip', 'active', 'socialLinks',
])
// Fields that appear in API responses or backups: ignored without a warning.
const EXPORT_ONLY_KEYS = new Set([
  '_id', 'id', 'displayName', 'cityName', 'cityType', 'neighborhoodName',
  'createdAt', 'updatedAt', 'legacyId',
])

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * Check one point object: match city / neighborhood by name and validate every
 * field. Runs in the browser (live preview) and on the server (import).
 */
export function parsePointObject(
  raw: unknown,
  cities: CityOption[],
  neighborhoods: NeighborhoodOption[],
  opts: ParseOptions = {},
): PointCheck {
  const errors: string[] = []
  const warnings: string[] = []
  const creates: PlacesToCreate = {}
  const fail = (): PointCheck => ({ ok: false, errors, warnings, creates })

  if (!isPlainObject(raw)) {
    errors.push('يجب أن تكون كل نقطة كائنًا بين { }')
    return fail()
  }
  const obj = raw

  const unknown = Object.keys(obj).filter((k) => !KNOWN_KEYS.has(k) && !EXPORT_ONLY_KEYS.has(k))
  if (unknown.length) warnings.push(`مفاتيح غير معروفة تم تجاهلها: ${unknown.join('، ')}`)

  // type — the key, or its Arabic label
  let type: PointType = DEFAULT_POINT_TYPE
  if (obj.type === undefined || obj.type === null || obj.type === '') {
    warnings.push('لم يُحدَّد type، فتم استخدام sale_point (نقطة بيع)')
  } else if (typeof obj.type === 'string' && isPointType(obj.type.trim())) {
    type = obj.type.trim() as PointType
  } else {
    const byLabel = POINT_TYPES.find((t) => typeof obj.type === 'string' && arabicKey(POINT_TYPE_LABELS[t]) === arabicKey(obj.type))
    if (byLabel) type = byLabel
    else errors.push(`قيمة type غير معروفة: ${JSON.stringify(obj.type)}. القيم المسموحة: ${POINT_TYPES.join('، ')}`)
  }

  // city — by id, else by name; a missing one can be marked "to create"
  let city: CityOption | undefined
  let cityIsNew = false
  if (typeof obj.cityId === 'string' && obj.cityId.trim()) {
    city = cities.find((c) => c._id === (obj.cityId as string).trim())
    if (!city && typeof obj.city !== 'string') errors.push(`لا توجد مدينة بالمعرّف cityId: ${obj.cityId}`)
  }
  if (!city) {
    if (typeof obj.city === 'string' && obj.city.trim()) {
      const key = arabicKey(obj.city)
      const matches = cities.filter((c) => arabicKey(c.name) === key)
      if (matches.length === 1) city = matches[0]
      else if (matches.length > 1) errors.push(`الاسم «${obj.city}» يطابق أكثر من مدينة. استخدم cityId بدلًا منه`)
      else if (opts.createCities) {
        const name = obj.city.trim()
        city = { _id: newCityId(name), name }
        cityIsNew = true
        creates.city = name
      } else {
        errors.push(`المدينة «${obj.city}» غير موجودة. فعّل «إضافة المدن غير الموجودة» لتُضاف تلقائيًا، أو صحّح الاسم`)
      }
    } else if (!errors.some((e) => e.includes('cityId'))) {
      errors.push('المفتاح city مطلوب (اسم المدينة)')
    }
  }

  // neighborhood (alias district) — by id, else by name inside the city; a
  // missing one can be marked "to create"
  let neighborhoodId: string | null = null
  let neighborhoodName: string | null = null
  const nbName = obj.neighborhood !== undefined ? obj.neighborhood : obj.district
  const nbId = typeof obj.neighborhoodId === 'string' ? obj.neighborhoodId.trim() : ''
  if (city && nbId) {
    const nb = cityIsNew ? undefined : neighborhoods.find((n) => n._id === nbId)
    if (nb && nb.cityId === city._id) {
      neighborhoodId = nb._id
      neighborhoodName = nb.name
    } else if (typeof nbName !== 'string') {
      errors.push(`لا يوجد حي بالمعرّف neighborhoodId: ${nbId} في «${city.name}»`)
    }
  }
  if (city && !neighborhoodId && nbName !== undefined && nbName !== null && nbName !== '') {
    if (typeof nbName !== 'string') {
      errors.push('neighborhood يجب أن يكون نصًا أو null')
    } else {
      const key = arabicKey(nbName)
      const match = cityIsNew
        ? undefined
        : neighborhoods.find((n) => n.cityId === city!._id && arabicKey(n.name) === key)
      if (match) {
        neighborhoodId = match._id
        neighborhoodName = match.name
      } else if (opts.createNeighborhoods) {
        const name = nbName.trim()
        neighborhoodId = newNeighborhoodId(city._id, name)
        neighborhoodName = name
        creates.neighborhood = { name, city: city.name }
      } else {
        errors.push(`الحي «${nbName}» غير موجود في «${city.name}». فعّل «إضافة الأحياء غير الموجودة» ليُضاف تلقائيًا، أو اجعل neighborhood: null واكتب extraLabel`)
      }
    }
  }

  // extraLabel — only used without a neighborhood
  let extraLabel: string | null = null
  if (obj.extraLabel !== undefined && obj.extraLabel !== null) {
    if (typeof obj.extraLabel !== 'string') errors.push('extraLabel يجب أن يكون نصًا أو null')
    else if (obj.extraLabel.trim()) {
      if (neighborhoodId) warnings.push('extraLabel يُستخدم فقط بدون حي، فتم تجاهله')
      else extraLabel = obj.extraLabel.trim()
    }
  }

  // lat / lng — numbers (numeric strings accepted), both or neither, in range
  const num = (v: unknown, key: string): number | null | undefined => {
    if (v === undefined || v === null || v === '') return null
    const n = typeof v === 'string' ? Number(v.trim()) : v
    if (typeof n !== 'number' || !Number.isFinite(n)) {
      errors.push(`${key} يجب أن يكون رقمًا أو null`)
      return undefined
    }
    return n
  }
  const lat = num(obj.lat, 'lat')
  const lng = num(obj.lng, 'lng')
  if (lat !== undefined && lng !== undefined) {
    if ((lat === null) !== (lng === null)) errors.push('اكتب lat و lng معًا، أو اجعل كليهما null')
    if (lat !== null && !isFiniteInRange(lat, LAT_RANGE)) errors.push(`lat يجب أن يكون بين ${LAT_RANGE[0]} و ${LAT_RANGE[1]}`)
    if (lng !== null && !isFiniteInRange(lng, LNG_RANGE)) errors.push(`lng يجب أن يكون بين ${LNG_RANGE[0]} و ${LNG_RANGE[1]}`)
  }
  const hasCoords = typeof lat === 'number' && typeof lng === 'number'

  // googleMapUrl — required; generated from the coordinates when empty
  let googleMapUrl = ''
  if (obj.googleMapUrl !== undefined && obj.googleMapUrl !== null && typeof obj.googleMapUrl !== 'string') {
    errors.push('googleMapUrl يجب أن يكون رابطًا نصيًا')
  } else if (typeof obj.googleMapUrl === 'string' && obj.googleMapUrl.trim()) {
    googleMapUrl = obj.googleMapUrl.trim()
    let valid = false
    try {
      const u = new URL(googleMapUrl)
      valid = u.protocol === 'https:' || u.protocol === 'http:'
    } catch {
      valid = false
    }
    if (!valid) errors.push('googleMapUrl ليس رابطًا صحيحًا (يجب أن يبدأ بـ https://)')
  } else if (hasCoords) {
    googleMapUrl = mapsSearchUrl(lat, lng)
    warnings.push('googleMapUrl فارغ، فتم إنشاء رابط بحث من lat و lng')
  } else {
    errors.push('googleMapUrl مطلوب (أو اكتب lat و lng ليُنشأ الرابط تلقائيًا)')
  }

  // vip / active — booleans with defaults
  const bool = (v: unknown, key: string, fallback: boolean): boolean => {
    if (v === undefined || v === null) return fallback
    if (typeof v === 'boolean') return v
    errors.push(`${key} يجب أن يكون true أو false`)
    return fallback
  }
  const vip = bool(obj.vip, 'vip', false)
  const active = bool(obj.active, 'active', true)

  // socialLinks — strings; missing keys become ""
  const socialLinks = emptySocialLinks()
  if (obj.socialLinks !== undefined && obj.socialLinks !== null) {
    if (!isPlainObject(obj.socialLinks)) {
      errors.push('socialLinks يجب أن يكون كائنًا بين { }')
    } else {
      const links = obj.socialLinks
      const extra = Object.keys(links).filter((k) => !(SOCIAL_KEYS as readonly string[]).includes(k))
      if (extra.length) warnings.push(`مفاتيح غير معروفة في socialLinks تم تجاهلها: ${extra.join('، ')}`)
      for (const k of SOCIAL_KEYS) {
        const v = links[k]
        if (v === undefined || v === null) continue
        if (typeof v !== 'string') errors.push(`socialLinks.${k} يجب أن يكون نصًا`)
        else socialLinks[k] = v.trim()
      }
      if (socialLinks.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(socialLinks.email)) {
        errors.push('socialLinks.email ليس بريدًا إلكترونيًا صحيحًا')
      }
    }
  }

  if (errors.length || !city || lat === undefined || lng === undefined) return fail()

  const values: PointFormValues = {
    cityId: city._id,
    neighborhoodId,
    extraLabel,
    googleMapUrl,
    vip,
    type,
    active,
    lat,
    lng,
    socialLinks,
  }
  const json: PointJson = {
    type,
    city: city.name,
    neighborhood: neighborhoodName,
    extraLabel,
    googleMapUrl,
    lat,
    lng,
    vip,
    active,
    socialLinks,
  }
  return { ok: true, values, json, warnings, creates }
}

export interface BatchParse {
  /** The text could not be read at all (syntax, empty list, too many points). */
  error?: string
  /** True when the text held a list of more than one point. */
  many: boolean
  items: PointCheck[]
}

/**
 * Parse pasted text holding one point { … }, a list [ {…}, {…} ], or
 * { "points": [ … ] }. Points in the list that sit within 30 m of an earlier
 * one get a warning.
 */
export function parsePointsText(
  text: string,
  cities: CityOption[],
  neighborhoods: NeighborhoodOption[],
  opts: ParseOptions = {},
): BatchParse {
  if (!text.trim()) return { error: 'الصق بيانات النقطة بصيغة JSON أولًا', many: false, items: [] }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (e) {
    return { error: `صيغة JSON غير صحيحة: ${(e as Error).message}`, many: false, items: [] }
  }
  if (isPlainObject(raw) && Array.isArray(raw.points)) raw = raw.points
  if (!Array.isArray(raw)) {
    return { many: false, items: [parsePointObject(raw, cities, neighborhoods, opts)] }
  }
  if (raw.length === 0) return { error: 'القائمة فارغة: أضف نقطة واحدة على الأقل بين [ ]', many: true, items: [] }
  if (raw.length > MAX_POINTS_PER_IMPORT) {
    return { error: `الحد الأقصى ${MAX_POINTS_PER_IMPORT} نقطة في المرة الواحدة (القائمة فيها ${raw.length})`, many: true, items: [] }
  }
  const items = raw.map((r) => parsePointObject(r, cities, neighborhoods, opts))
  items.forEach((item, j) => {
    if (!item.ok || item.values.lat == null || item.values.lng == null) return
    for (let i = 0; i < j; i++) {
      const other = items[i]
      if (!other.ok || other.values.lat == null || other.values.lng == null) continue
      const m = distanceMeters(item.values.lat, item.values.lng, other.values.lat, other.values.lng)
      if (m <= NEARBY_M) {
        item.warnings.push(`على بُعد ${Math.round(m)} م من النقطة رقم ${i + 1} في نفس القائمة`)
        break
      }
    }
  })
  return { many: raw.length > 1, items }
}

/** One point from text (a list with exactly one point is accepted). */
export function parsePointJson(
  text: string,
  cities: CityOption[],
  neighborhoods: NeighborhoodOption[],
  opts: ParseOptions = {},
): PointCheck {
  const r = parsePointsText(text, cities, neighborhoods, opts)
  if (r.error) return { ok: false, errors: [r.error], warnings: [], creates: {} }
  if (r.many) {
    return { ok: false, errors: ['أدخل نقطة واحدة بين { } وليس قائمة من النقاط'], warnings: [], creates: {} }
  }
  return r.items[0]
}

/**
 * The distinct cities and districts a set of points needs created. The first
 * spelling of a name wins, as on the server (POST /api/sales-points/import).
 */
export function collectCreates(items: PointCheck[]): {
  cities: string[]
  neighborhoods: { name: string; city: string }[]
} {
  const cities = new Map<string, string>()
  const neighborhoods = new Map<string, { name: string; city: string }>()
  for (const item of items) {
    const city = item.creates.city
    if (city && !cities.has(arabicKey(city))) cities.set(arabicKey(city), city)
    const nb = item.creates.neighborhood
    const nbKey = nb && `${arabicKey(nb.city)}|${arabicKey(nb.name)}`
    if (nb && nbKey && !neighborhoods.has(nbKey)) neighborhoods.set(nbKey, nb)
  }
  return { cities: [...cities.values()], neighborhoods: [...neighborhoods.values()] }
}

/** A two-point list example for importing several points at once. */
export function templateManyJson(cities: CityOption[], neighborhoods: NeighborhoodOption[]): PointJson[] {
  const first = templateJson(cities, neighborhoods)
  return [
    first,
    {
      ...first,
      type: 'sale_point',
      neighborhood: null,
      extraLabel: 'شارع الملك فهد',
      googleMapUrl: mapsSearchUrl(24.7255, 46.6417),
      lat: 24.7255,
      lng: 46.6417,
      socialLinks: emptySocialLinks(),
    },
  ]
}
