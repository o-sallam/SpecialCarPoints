'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  FileJson,
  Layers,
  ListChecks,
  PlusCircle,
  XCircle,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Spinner } from '@/components/admin/loaders'
import { copyText } from '@/lib/clipboard'
import { arabicNoun, NOUNS } from '@/lib/arabic-count'
import {
  collectCreates,
  distanceMeters,
  formatJson,
  KEY_GUIDE,
  MAX_POINTS_PER_IMPORT,
  NEARBY_M,
  parsePointsText,
  recordToFormValues,
  templateJson,
  templateManyJson,
  toPointJson,
  type CityOption,
  type NeighborhoodOption,
  type PointCheck,
  type PointFormValues,
} from '@/lib/point-json'
import { normalizePointType, POINT_TYPE_LABELS } from '@/lib/point-type'

/** A row of GET /api/sales-points (only the fields used here). */
interface ListedPoint {
  _id: string
  displayName: string
  cityName: string
  type: string
  lat: number | null
  lng: number | null
}

/** Places created while applying one point to the form. */
export interface AddedPlaces {
  cities: CityOption[]
  neighborhoods: NeighborhoodOption[]
}

interface PointJsonDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * form:   one point fills the form; a list of points is added directly.
   * import: everything is added directly (the points list page).
   */
  mode?: 'form' | 'import'
  /** The form's current values: "بيانات النموذج" loads them into the editor. */
  current?: PointFormValues
  /** Loaded from the API when not given. */
  cities?: CityOption[]
  neighborhoods?: NeighborhoodOption[]
  /** Fill the form with the parsed values (the point itself is not saved here). */
  onApply?: (values: PointFormValues, added: AddedPlaces) => void
  /** Called after points were added directly. */
  onImported?: (count: number) => void
  isEditing?: boolean
  /** The point being edited, left out of the "nearby point" warning. */
  pointId?: string
}

interface ServerItemError {
  index: number
  errors: string[]
}

const PREFS_KEY = 'sc-json-create-places'

const toolButton =
  'inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 text-sm text-[var(--color-text)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] disabled:pointer-events-none disabled:opacity-60'

const checkbox = 'h-4 w-4 shrink-0 cursor-pointer rounded-[var(--radius-xs)] accent-[var(--color-primary)]'

function describe(item: PointCheck): string {
  if (!item.ok) return 'بها أخطاء'
  return [
    POINT_TYPE_LABELS[item.values.type],
    item.json.city,
    item.json.neighborhood ?? item.json.extraLabel ?? 'المدينة فقط',
    item.values.vip ? 'VIP' : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

/** «إضافة النقطة» / «إضافة نقطتين» / «إضافة 5 نقاط» / «إضافة 12 نقطة» */
function addLabel(n: number): string {
  if (n === 1) return 'إضافة النقطة'
  if (n === 2) return 'إضافة نقطتين'
  return `إضافة ${n} ${arabicNoun(n, NOUNS.pointGenitive)}`
}

/** The raw list of point objects from the editor text (for the import call). */
function rawPoints(text: string): unknown[] {
  const raw: unknown = JSON.parse(text)
  if (Array.isArray(raw)) return raw
  if (raw && typeof raw === 'object' && Array.isArray((raw as { points?: unknown }).points)) {
    return (raw as { points: unknown[] }).points
  }
  return [raw]
}

export default function PointJsonDialog({
  open,
  onOpenChange,
  mode = 'form',
  current,
  cities: citiesProp,
  neighborhoods: neighborhoodsProp,
  onApply,
  onImported,
  isEditing,
  pointId,
}: PointJsonDialogProps) {
  const baseId = useId()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [text, setText] = useState('')
  const [points, setPoints] = useState<ListedPoint[] | null>(null)
  const [loaded, setLoaded] = useState<{ cities: CityOption[]; neighborhoods: NeighborhoodOption[] } | null>(null)
  const [source, setSource] = useState('')
  const [loadingSource, setLoadingSource] = useState(false)
  const [copied, setCopied] = useState<'editor' | 'template' | 'templateMany' | null>(null)
  const [busy, setBusy] = useState(false)
  const [serverErrors, setServerErrors] = useState<ServerItemError[] | null>(null)
  // Districts are created by default (the usual case: a new car wash in a
  // district nobody added yet); cities only when asked. Remembered per browser.
  const [createNeighborhoods, setCreateNeighborhoods] = useState(true)
  const [createCities, setCreateCities] = useState(false)
  const startedRef = useRef(false)

  const cities = citiesProp ?? loaded?.cities ?? null
  const neighborhoods = neighborhoodsProp ?? loaded?.neighborhoods ?? null
  const ready = cities !== null && neighborhoods !== null
  const importOnly = mode === 'import'

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null')
      if (saved && typeof saved === 'object') {
        if (typeof saved.neighborhoods === 'boolean') setCreateNeighborhoods(saved.neighborhoods)
        if (typeof saved.cities === 'boolean') setCreateCities(saved.cities)
      }
    } catch {
      // ignore unreadable preferences
    }
  }, [])
  function savePrefs(next: { neighborhoods: boolean; cities: boolean }) {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next))
    } catch {
      // storage can be unavailable (private mode); the toggle still works
    }
  }

  // Cities and districts, when the page did not pass them (the list page).
  useEffect(() => {
    if (!open || (citiesProp && neighborhoodsProp) || loaded) return
    Promise.all([fetch('/api/cities'), fetch('/api/neighborhoods')])
      .then(([c, n]) => Promise.all([c.json(), n.json()]))
      .then(([c, n]) =>
        setLoaded({
          cities: (Array.isArray(c) ? c : []).map((x: CityOption) => ({ _id: String(x._id), name: x.name })),
          neighborhoods: (Array.isArray(n) ? n : []).map((x: NeighborhoodOption) => ({
            _id: String(x._id),
            name: x.name,
            cityId: String(x.cityId),
          })),
        }),
      )
      .catch(() => setLoaded({ cities: [], neighborhoods: [] }))
  }, [open, citiesProp, neighborhoodsProp, loaded])

  // The point list for "نسخ من نقطة موجودة" and the nearby check, loaded once.
  useEffect(() => {
    if (!open || points) return
    fetch('/api/sales-points')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setPoints(Array.isArray(d) ? d : []))
      .catch(() => setPoints([]))
  }, [open, points])

  const template = useMemo(
    () => (cities && neighborhoods ? formatJson(templateJson(cities, neighborhoods)) : ''),
    [cities, neighborhoods],
  )
  const templateMany = useMemo(
    () => (cities && neighborhoods ? formatJson(templateManyJson(cities, neighborhoods)) : ''),
    [cities, neighborhoods],
  )
  const currentJson = useMemo(
    () => (cities && neighborhoods && current ? formatJson(toPointJson(current, cities, neighborhoods)) : ''),
    [current, cities, neighborhoods],
  )

  // Each open starts from the form when it has data, else from a template —
  // once the city list is there to build it from.
  useEffect(() => {
    if (!open) {
      startedRef.current = false
      return
    }
    if (startedRef.current || !ready) return
    startedRef.current = true
    setText(importOnly ? templateMany : current?.cityId ? currentJson : template)
    setSource('')
    setServerErrors(null)
    // only when opening: later form edits must not overwrite what is being typed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, ready])

  const batch = useMemo(
    () =>
      cities && neighborhoods
        ? parsePointsText(text, cities, neighborhoods, { createNeighborhoods, createCities })
        : { many: false, items: [] as PointCheck[] },
    [text, cities, neighborhoods, createNeighborhoods, createCities],
  )
  // A list is added directly, except on the edit page (one point only there).
  const bulk = importOnly || (batch.many && !isEditing)
  const editingList = !!isEditing && batch.many

  // Copying a point and forgetting to change its location is the usual way to
  // end up with a duplicate: say so before anything is saved.
  const nearby = useMemo(
    () =>
      batch.items.map((item) => {
        if (!item.ok || item.values.lat == null || item.values.lng == null || !points) return null
        let best: { name: string; m: number } | null = null
        for (const p of points) {
          if (p._id === pointId || p.lat == null || p.lng == null) continue
          const m = distanceMeters(item.values.lat, item.values.lng, p.lat, p.lng)
          if (m <= NEARBY_M && (!best || m < best.m)) best = { name: p.displayName, m }
        }
        return best
      }),
    [batch, points, pointId],
  )

  const creates = useMemo(() => collectCreates(batch.items.filter((i) => i.ok)), [batch])
  const total = batch.items.length
  const invalid = batch.items.filter((i) => !i.ok).length
  const canSubmit = ready && !busy && !batch.error && total > 0 && invalid === 0 && !editingList

  const grouped = useMemo(() => {
    const byCity = new Map<string, ListedPoint[]>()
    for (const p of points ?? []) {
      const list = byCity.get(p.cityName) ?? []
      list.push(p)
      byCity.set(p.cityName, list)
    }
    return [...byCity.entries()].sort((a, b) => b[1].length - a[1].length)
  }, [points])

  function load(next: string) {
    setText(next)
    setSource('')
    setServerErrors(null)
  }

  async function loadExisting(id: string) {
    setSource(id)
    if (!id || !cities || !neighborhoods) return
    setLoadingSource(true)
    try {
      const res = await fetch(`/api/sales-points/${id}`)
      if (!res.ok) throw new Error()
      const values = recordToFormValues(await res.json())
      setText(formatJson(toPointJson(values, cities, neighborhoods)))
      setServerErrors(null)
    } catch {
      toast.error('تعذر تحميل بيانات النقطة')
    } finally {
      setLoadingSource(false)
    }
  }

  async function copy(kind: 'editor' | 'template' | 'templateMany') {
    const value = kind === 'editor' ? text : kind === 'template' ? template : templateMany
    const ok = await copyText(value)
    if (!ok) {
      toast.error('تعذر النسخ. حدد النص وانسخه يدويًا')
      return
    }
    setCopied(kind)
    window.setTimeout(() => setCopied((c) => (c === kind ? null : c)), 1600)
  }

  // One point → fill the form, creating its city / district first if needed.
  async function applyToForm() {
    const item = batch.items[0]
    if (!item?.ok || !onApply) return
    setBusy(true)
    const added: AddedPlaces = { cities: [], neighborhoods: [] }
    try {
      let values = item.values
      if (item.creates.city) {
        const res = await fetch('/api/cities', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: item.creates.city, type: 'مدينة' }),
        })
        if (!res.ok) throw new Error('city')
        const c = await res.json()
        added.cities.push({ _id: String(c._id), name: c.name })
        values = { ...values, cityId: String(c._id) }
      }
      if (item.creates.neighborhood) {
        const res = await fetch('/api/neighborhoods', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: item.creates.neighborhood.name, cityId: values.cityId }),
        })
        if (!res.ok) throw new Error('neighborhood')
        const n = await res.json()
        added.neighborhoods.push({ _id: String(n._id), name: n.name, cityId: String(n.cityId) })
        values = { ...values, neighborhoodId: String(n._id) }
      }
      onApply(values, added)
      onOpenChange(false)
      const placeNote = [
        ...added.cities.map((c) => `مدينة «${c.name}»`),
        ...added.neighborhoods.map((n) => `حي «${n.name}»`),
      ].join(' و')
      toast.success(
        `${placeNote ? `تمت إضافة ${placeNote}. ` : ''}تم ملء النموذج من JSON. راجع البيانات ثم اضغط «${isEditing ? 'تحديث' : 'إضافة'}»`,
      )
    } catch (e) {
      toast.error((e as Error).message === 'city' ? 'تعذرت إضافة المدينة' : 'تعذرت إضافة الحي')
    } finally {
      setBusy(false)
    }
  }

  // Several points (or the list page) → add them all at once on the server.
  async function importAll() {
    setBusy(true)
    setServerErrors(null)
    try {
      const res = await fetch('/api/sales-points/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ points: rawPoints(text), createNeighborhoods, createCities }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        const places = [
          data.newCities?.length ? `${data.newCities.length} مدينة جديدة` : '',
          data.newNeighborhoods?.length ? `${data.newNeighborhoods.length} حي جديد` : '',
        ]
          .filter(Boolean)
          .join(' و')
        toast.success(
          `تمت إضافة ${data.created} ${arabicNoun(data.created, NOUNS.point)}${places ? ` و${places}` : ''}`,
        )
        onOpenChange(false)
        onImported?.(data.created)
      } else if (Array.isArray(data.items)) {
        setServerErrors(data.items)
        toast.error('لم تتم إضافة أي نقطة. صحح الأخطاء المعروضة ثم أعد المحاولة')
      } else {
        toast.error('تعذرت إضافة النقاط')
      }
    } catch {
      toast.error('تعذرت إضافة النقاط')
    } finally {
      setBusy(false)
    }
  }

  function submit() {
    if (!canSubmit) return
    if (bulk) importAll()
    else applyToForm()
  }

  const title = importOnly ? 'استيراد نقاط عبر JSON' : 'إدخال النقطة عبر JSON'
  const description = importOnly
    ? 'الصق نقطة واحدة { … } أو عدة نقاط داخل قائمة [ … ]. تُضاف كلها معًا، ولا يُضاف شيء إذا كان في إحداها خطأ.'
    : isEditing
      ? 'الصق بيانات النقطة أو عدّلها، ثم اضغط «تطبيق على النموذج». لا يُحفظ شيء قبل أن تضغط «تحديث».'
      : 'الصق بيانات نقطة لملء النموذج، أو قائمة [ … ] من عدة نقاط لإضافتها مرة واحدة.'

  const primaryLabel = bulk ? addLabel(total) : 'تطبيق على النموذج'
  const serverErrorsFor = (i: number) => serverErrors?.find((e) => e.index === i)?.errors ?? []

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent
        onOpenAutoFocus={(e) => {
          // start in the editor, not on the first toolbar button
          e.preventDefault()
          textareaRef.current?.focus()
          textareaRef.current?.setSelectionRange(0, 0)
        }}
        className="max-h-[92vh] max-w-5xl overflow-y-auto overscroll-contain bg-[var(--color-surface)] text-[var(--color-text)] [&>button.absolute]:left-4 [&>button.absolute]:right-auto"
      >
        <DialogHeader className="text-start sm:text-start">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="text-[var(--color-text-secondary)]">{description}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
          {/* Editor */}
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[var(--color-text-secondary)]">ابدأ من:</span>
              <button type="button" className={toolButton} onClick={() => load(template)} disabled={!ready}>
                <FileJson className="h-4 w-4" aria-hidden="true" />
                القالب
              </button>
              {!isEditing && (
                <button type="button" className={toolButton} onClick={() => load(templateMany)} disabled={!ready}>
                  <Layers className="h-4 w-4" aria-hidden="true" />
                  قالب لعدة نقاط
                </button>
              )}
              {!importOnly && (
                <button
                  type="button"
                  className={toolButton}
                  onClick={() => load(currentJson)}
                  disabled={!ready || !current?.cityId}
                  title={current?.cityId ? undefined : 'النموذج فارغ'}
                >
                  <ListChecks className="h-4 w-4" aria-hidden="true" />
                  بيانات النموذج
                </button>
              )}
              <label className="relative inline-flex items-center">
                <span className="sr-only">نسخ من نقطة موجودة</span>
                <select
                  value={source}
                  onChange={(e) => loadExisting(e.target.value)}
                  disabled={!points || !ready || loadingSource}
                  className="min-h-9 max-w-[16rem] rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] pe-8 ps-3.5 text-sm text-[var(--color-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                >
                  <option value="">{points ? 'نسخ من نقطة موجودة…' : 'جاري تحميل النقاط…'}</option>
                  {grouped.map(([cityName, list]) => (
                    <optgroup key={cityName} label={cityName}>
                      {list.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.displayName} — {POINT_TYPE_LABELS[normalizePointType(p.type)]}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                {loadingSource && (
                  <span className="absolute end-3">
                    <Spinner />
                  </span>
                )}
              </label>
            </div>

            <div className="relative" dir="ltr">
              <button
                type="button"
                onClick={() => copy('editor')}
                dir="rtl"
                className="absolute right-5 top-2 z-[1] inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-medium text-[var(--color-text)] shadow-[var(--shadow-sm)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
              >
                {copied === 'editor' ? (
                  <Check className="h-3.5 w-3.5 text-[var(--color-success)]" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copied === 'editor' ? 'تم النسخ' : 'نسخ JSON'}
              </button>
              <textarea
                ref={textareaRef}
                dir="ltr"
                value={text}
                onChange={(e) => {
                  setText(e.target.value)
                  if (serverErrors) setServerErrors(null)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault()
                    submit()
                  }
                }}
                rows={bulk ? 16 : 20}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                aria-label="بيانات النقاط بصيغة JSON"
                aria-describedby={`${baseId}-status`}
                aria-invalid={(ready && (!!batch.error || invalid > 0)) || undefined}
                className={`block w-full resize-y overscroll-contain rounded-[var(--radius-md)] border bg-[var(--color-background)] p-3 font-mono text-[13px] leading-5 text-[var(--color-text)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] ${
                  ready && (batch.error || invalid > 0) ? 'border-[var(--color-error)]' : 'border-[var(--color-border)]'
                }`}
              />
            </div>

            {/* Places that do not exist yet */}
            <fieldset className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <legend className="sr-only">الأماكن غير الموجودة</legend>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className={checkbox}
                  checked={createNeighborhoods}
                  onChange={(e) => {
                    setCreateNeighborhoods(e.target.checked)
                    savePrefs({ neighborhoods: e.target.checked, cities: createCities })
                  }}
                />
                إضافة الأحياء غير الموجودة تلقائيًا
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className={checkbox}
                  checked={createCities}
                  onChange={(e) => {
                    setCreateCities(e.target.checked)
                    savePrefs({ neighborhoods: createNeighborhoods, cities: e.target.checked })
                  }}
                />
                إضافة المدن غير الموجودة تلقائيًا
              </label>
            </fieldset>

            {/* Validation status */}
            <div className="space-y-2 text-sm">
              <div id={`${baseId}-status`} role="status" aria-live="polite">
                {!ready ? (
                  <p className="flex items-center gap-2 text-[var(--color-text-secondary)]">
                    <Spinner /> جاري تحميل المدن والأحياء…
                  </p>
                ) : batch.error ? (
                  <p className="flex items-start gap-2 rounded-[var(--radius-md)] bg-[var(--color-error-soft)] px-3 py-2">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-error)]" aria-hidden="true" />
                    <span>{batch.error}</span>
                  </p>
                ) : editingList ? (
                  <p className="flex items-start gap-2 rounded-[var(--radius-md)] bg-[var(--color-error-soft)] px-3 py-2">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-error)]" aria-hidden="true" />
                    <span>في صفحة التعديل أدخل نقطة واحدة بين {'{ }'}. لإضافة عدة نقاط استخدم «استيراد JSON» في قائمة النقاط.</span>
                  </p>
                ) : bulk ? (
                  <p
                    className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[var(--radius-md)] px-3 py-2 ${
                      invalid ? 'bg-[var(--color-error-soft)]' : 'bg-[var(--color-success-soft)]'
                    }`}
                  >
                    {invalid ? (
                      <XCircle className="h-4 w-4 shrink-0 text-[var(--color-error)]" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--color-success)]" aria-hidden="true" />
                    )}
                    <span className="font-semibold">
                      <bdi className="tnum">{total}</bdi> {arabicNoun(total, NOUNS.point)}
                    </span>
                    <span>
                      صالحة: <bdi className="tnum">{total - invalid}</bdi>
                    </span>
                    {invalid > 0 && (
                      <span>
                        بها أخطاء: <bdi className="tnum">{invalid}</bdi>
                      </span>
                    )}
                  </p>
                ) : batch.items[0]?.ok ? (
                  <p className="flex items-start gap-2 rounded-[var(--radius-md)] bg-[var(--color-success-soft)] px-3 py-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-success)]" aria-hidden="true" />
                    <span>
                      <span className="font-semibold">البيانات صالحة:</span> {describe(batch.items[0])}
                    </span>
                  </p>
                ) : batch.items[0] ? (
                  <ul className="space-y-1 rounded-[var(--radius-md)] bg-[var(--color-error-soft)] px-3 py-2">
                    {(batch.items[0] as Extract<PointCheck, { ok: false }>).errors.map((err) => (
                      <li key={err} className="flex items-start gap-2">
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-error)]" aria-hidden="true" />
                        <span>{err}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>

              {/* New places that will be created */}
              {ready && !batch.error && !editingList && (creates.cities.length > 0 || creates.neighborhoods.length > 0) && (
                <ul className="space-y-1 rounded-[var(--radius-md)] bg-[var(--color-primary-soft)] px-3 py-2">
                  {creates.cities.map((c) => (
                    <li key={`c-${c}`} className="flex items-start gap-2">
                      <PlusCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
                      <span>
                        ستُضاف مدينة جديدة: <strong>{c}</strong>
                      </span>
                    </li>
                  ))}
                  {creates.neighborhoods.map((n) => (
                    <li key={`n-${n.city}-${n.name}`} className="flex items-start gap-2">
                      <PlusCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
                      <span>
                        سيُضاف حي جديد: <strong>{n.name}</strong> في {n.city}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {/* Single point: warnings */}
              {ready && !bulk && batch.items[0] && (batch.items[0].warnings.length > 0 || nearby[0]) && (
                <ul className="space-y-1 rounded-[var(--radius-md)] bg-[var(--pill-warning-bg)] px-3 py-2 text-[var(--pill-warning-text)]">
                  {nearby[0] && (
                    <li className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        توجد نقطة على بُعد {Math.round(nearby[0].m)} م من هذا الموقع: «{nearby[0].name}». تأكد من تغيير lat و lng إذا كانت هذه نقطة جديدة.
                      </span>
                    </li>
                  )}
                  {batch.items[0].warnings.map((w) => (
                    <li key={w} className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{w}</span>
                    </li>
                  ))}
                </ul>
              )}

              {/* Several points: one row each */}
              {ready && bulk && !batch.error && !editingList && total > 0 && (
                <ol
                  aria-label="النقاط في القائمة"
                  // scrollable: reachable with the keyboard to scroll it
                  tabIndex={0}
                  className="max-h-72 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] divide-y divide-[var(--color-border)] overflow-y-auto overscroll-contain rounded-[var(--radius-md)] border border-[var(--color-border)]"
                >
                  {batch.items.map((item, i) => {
                    const errs = [...(item.ok ? [] : item.errors), ...serverErrorsFor(i)]
                    const warns = [
                      ...(nearby[i] ? [`على بُعد ${Math.round(nearby[i]!.m)} م من «${nearby[i]!.name}»`] : []),
                      ...item.warnings,
                    ]
                    return (
                      <li key={i} className="space-y-1 px-3 py-2">
                        <div className="flex items-center gap-2">
                          <span className="tnum inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-[var(--color-background)] px-1.5 text-xs font-semibold">
                            {i + 1}
                          </span>
                          {errs.length ? (
                            <XCircle className="h-4 w-4 shrink-0 text-[var(--color-error)]" aria-label="بها أخطاء" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--color-success)]" aria-label="صالحة" />
                          )}
                          <span className="min-w-0 truncate">{describe(item)}</span>
                        </div>
                        {errs.map((err) => (
                          <p key={err} className="ps-8 text-xs text-[var(--color-error)]">
                            {err}
                          </p>
                        ))}
                        {warns.map((w) => (
                          <p key={w} className="flex items-start gap-1.5 ps-8 text-xs text-[var(--pill-warning-text)]">
                            <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                            {w}
                          </p>
                        ))}
                      </li>
                    )
                  })}
                </ol>
              )}
            </div>
          </div>

          {/* Key guide */}
          <aside aria-labelledby={`${baseId}-keys`} className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 id={`${baseId}-keys`} className="text-sm font-semibold">
                المفاتيح ومعناها
              </h3>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={toolButton} onClick={() => copy('template')} disabled={!ready}>
                  {copied === 'template' ? (
                    <Check className="h-4 w-4 text-[var(--color-success)]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )}
                  {copied === 'template' ? 'تم النسخ' : 'نسخ القالب'}
                </button>
                {!isEditing && (
                  <button type="button" className={toolButton} onClick={() => copy('templateMany')} disabled={!ready}>
                    {copied === 'templateMany' ? (
                      <Check className="h-4 w-4 text-[var(--color-success)]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                    {copied === 'templateMany' ? 'تم النسخ' : 'نسخ قالب القائمة'}
                  </button>
                )}
              </div>
            </div>
            <dl className="divide-y divide-[var(--color-border)] overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)]">
              {KEY_GUIDE.map((k) => (
                <div key={k.key} className="space-y-1 px-3 py-2">
                  <dt className="flex flex-wrap items-center gap-2">
                    <code dir="ltr" className="rounded bg-[var(--color-background)] px-1.5 py-0.5 font-mono text-[13px] font-semibold">
                      {k.key}
                    </code>
                    {k.required ? (
                      <span className="status-pill status-sale">مطلوب</span>
                    ) : (
                      <span className="text-xs text-[var(--color-text-secondary)]">اختياري</span>
                    )}
                  </dt>
                  <dd className="space-y-0.5 text-xs text-[var(--color-text-secondary)]">
                    <code dir="ltr" className="block font-mono text-[12px] text-[var(--color-text)]">
                      {k.accepts}
                    </code>
                    <span className="block">{k.note}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <ul className="list-disc space-y-1 ps-4 text-xs text-[var(--color-text-secondary)]">
              <li>
                لعدة نقاط: ضع الكائنات داخل قائمة <code dir="ltr" className="font-mono">[ {'{…}'}, {'{…}'} ]</code> (حتى{' '}
                {MAX_POINTS_PER_IMPORT} نقطة).
              </li>
              <li>أسماء المدن والأحياء تُطابق دون اعتبار «ال» وأشكال الهمزة والتاء المربوطة والألف المقصورة.</li>
              <li>يمكن لصق نقطة منسوخة من زر «JSON» في قائمة النقاط.</li>
            </ul>
          </aside>
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-[var(--color-border)] pt-4 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-[var(--color-primary)] px-6 text-sm font-medium text-[var(--color-on-primary)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy && <Spinner />}
            {primaryLabel}
          </button>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={busy}
            className="inline-flex min-h-10 items-center justify-center rounded-full border border-[var(--color-border)] px-6 text-sm text-[var(--color-text)] transition-colors hover:bg-[var(--color-background)] disabled:opacity-50"
          >
            إلغاء
          </button>
          <p className="text-xs text-[var(--color-text-muted)] sm:ms-auto">
            <kbd dir="ltr" className="font-mono">
              Ctrl + Enter
            </kbd>{' '}
            {bulk ? 'للإضافة' : 'للتطبيق'}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
