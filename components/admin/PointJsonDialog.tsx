'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  FileJson,
  ListChecks,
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
import {
  formatJson,
  KEY_GUIDE,
  parsePointJson,
  recordToFormValues,
  templateJson,
  toPointJson,
  type CityOption,
  type NeighborhoodOption,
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

interface PointJsonDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The form's current values: "بيانات النموذج" loads them into the editor. */
  current: PointFormValues
  cities: CityOption[]
  neighborhoods: NeighborhoodOption[]
  /** Fill the form with the parsed values (nothing is saved here). */
  onApply: (values: PointFormValues) => void
  isEditing?: boolean
  /** The point being edited, left out of the "nearby point" warning. */
  pointId?: string
}

const NEARBY_M = 30

function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const rad = (d: number) => (d * Math.PI) / 180
  const h =
    Math.sin(rad(bLat - aLat) / 2) ** 2 +
    Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(rad(bLng - aLng) / 2) ** 2
  return 2 * 6371000 * Math.asin(Math.sqrt(h))
}

const toolButton =
  'inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 text-sm text-[var(--color-text)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] disabled:opacity-60'

export default function PointJsonDialog({
  open,
  onOpenChange,
  current,
  cities,
  neighborhoods,
  onApply,
  isEditing,
  pointId,
}: PointJsonDialogProps) {
  const statusId = useId()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [text, setText] = useState('')
  const [points, setPoints] = useState<ListedPoint[] | null>(null)
  const [source, setSource] = useState('')
  const [loadingSource, setLoadingSource] = useState(false)
  const [copied, setCopied] = useState<'editor' | 'template' | null>(null)

  const template = useMemo(() => formatJson(templateJson(cities, neighborhoods)), [cities, neighborhoods])
  const currentJson = useMemo(
    () => formatJson(toPointJson(current, cities, neighborhoods)),
    [current, cities, neighborhoods],
  )

  // Each open starts from the form when it has data, else from the template.
  useEffect(() => {
    if (!open) return
    setText(current.cityId ? currentJson : template)
    setSource('')
    // only on open: later form edits must not overwrite what is being typed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // The point list for "نسخ من نقطة موجودة" and the nearby check, loaded once.
  useEffect(() => {
    if (!open || points) return
    fetch('/api/sales-points')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setPoints(Array.isArray(d) ? d : []))
      .catch(() => setPoints([]))
  }, [open, points])

  const result = useMemo(() => parsePointJson(text, cities, neighborhoods), [text, cities, neighborhoods])

  // Copying an existing point and forgetting to change the location is the
  // usual way to end up with a duplicate: say so before it is saved.
  const nearby = useMemo(() => {
    if (!result.ok || result.values.lat == null || result.values.lng == null || !points) return null
    const { lat, lng } = result.values
    let best: { name: string; m: number } | null = null
    for (const p of points) {
      if (p._id === pointId || p.lat == null || p.lng == null) continue
      const m = distanceMeters(lat, lng, p.lat, p.lng)
      if (m <= NEARBY_M && (!best || m < best.m)) best = { name: p.displayName, m }
    }
    return best
  }, [result, points, pointId])

  const grouped = useMemo(() => {
    const byCity = new Map<string, ListedPoint[]>()
    for (const p of points ?? []) {
      const list = byCity.get(p.cityName) ?? []
      list.push(p)
      byCity.set(p.cityName, list)
    }
    return [...byCity.entries()].sort((a, b) => b[1].length - a[1].length)
  }, [points])

  async function loadExisting(id: string) {
    setSource(id)
    if (!id) return
    setLoadingSource(true)
    try {
      const res = await fetch(`/api/sales-points/${id}`)
      if (!res.ok) throw new Error()
      const values = recordToFormValues(await res.json())
      setText(formatJson(toPointJson(values, cities, neighborhoods)))
    } catch {
      toast.error('تعذر تحميل بيانات النقطة')
    } finally {
      setLoadingSource(false)
    }
  }

  async function copy(kind: 'editor' | 'template') {
    const ok = await copyText(kind === 'editor' ? text : template)
    if (!ok) {
      toast.error('تعذر النسخ. حدد النص وانسخه يدويًا')
      return
    }
    setCopied(kind)
    window.setTimeout(() => setCopied((c) => (c === kind ? null : c)), 1600)
  }

  function apply() {
    if (!result.ok) return
    onApply(result.values)
    onOpenChange(false)
    toast.success(`تم ملء النموذج من JSON. راجع البيانات ثم اضغط «${isEditing ? 'تحديث' : 'إضافة'}»`)
  }

  const summary = result.ok
    ? [
        POINT_TYPE_LABELS[result.values.type],
        result.json.city,
        result.json.neighborhood ?? result.json.extraLabel ?? 'المدينة فقط',
        result.values.vip ? 'VIP' : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : ''

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onOpenAutoFocus={(e) => {
          // start in the editor, not on the first toolbar button
          e.preventDefault()
          textareaRef.current?.focus()
          textareaRef.current?.setSelectionRange(0, 0)
        }}
        className="max-h-[92vh] max-w-5xl overflow-y-auto bg-[var(--color-surface)] text-[var(--color-text)] [&>button.absolute]:left-4 [&>button.absolute]:right-auto">
        <DialogHeader className="text-start sm:text-start">
          <DialogTitle>إدخال النقطة عبر JSON</DialogTitle>
          <DialogDescription className="text-[var(--color-text-secondary)]">
            الصق بيانات النقطة أو عدّل القالب، ثم اضغط «تطبيق على النموذج». لا يُحفظ شيء قبل أن تضغط «
            {isEditing ? 'تحديث' : 'إضافة'}».
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
          {/* Editor */}
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[var(--color-text-secondary)]">ابدأ من:</span>
              <button type="button" className={toolButton} onClick={() => { setText(template); setSource('') }}>
                <FileJson className="h-4 w-4" aria-hidden="true" />
                القالب
              </button>
              <button
                type="button"
                className={toolButton}
                onClick={() => { setText(currentJson); setSource('') }}
                disabled={!current.cityId}
                title={current.cityId ? undefined : 'النموذج فارغ'}
              >
                <ListChecks className="h-4 w-4" aria-hidden="true" />
                بيانات النموذج
              </button>
              <label className="relative inline-flex items-center">
                <span className="sr-only">نسخ من نقطة موجودة</span>
                <select
                  value={source}
                  onChange={(e) => loadExisting(e.target.value)}
                  disabled={!points || loadingSource}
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
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault()
                    apply()
                  }
                }}
                rows={20}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                aria-label="بيانات النقطة بصيغة JSON"
                aria-describedby={statusId}
                aria-invalid={!result.ok || undefined}
                className={`block w-full resize-y rounded-[var(--radius-md)] border bg-[var(--color-background)] p-3 font-mono text-[13px] leading-5 text-[var(--color-text)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] ${
                  result.ok ? 'border-[var(--color-border)]' : 'border-[var(--color-error)]'
                }`}
              />
            </div>

            {/* Validation status */}
            <div id={statusId} role="status" aria-live="polite" className="space-y-2 text-sm">
              {result.ok ? (
                <p className="flex items-start gap-2 rounded-[var(--radius-md)] bg-[var(--color-success-soft)] px-3 py-2 text-[var(--color-text)]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-success)]" aria-hidden="true" />
                  <span>
                    <span className="font-semibold">البيانات صالحة:</span> {summary}
                  </span>
                </p>
              ) : (
                <ul className="space-y-1 rounded-[var(--radius-md)] bg-[var(--color-error-soft)] px-3 py-2 text-[var(--color-text)]">
                  {result.errors.map((err) => (
                    <li key={err} className="flex items-start gap-2">
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-error)]" aria-hidden="true" />
                      <span>{err}</span>
                    </li>
                  ))}
                </ul>
              )}
              {(result.warnings.length > 0 || nearby) && (
                <ul className="space-y-1 rounded-[var(--radius-md)] bg-[var(--pill-warning-bg)] px-3 py-2 text-[var(--pill-warning-text)]">
                  {nearby && (
                    <li className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        توجد نقطة على بُعد {Math.round(nearby.m)} م من هذا الموقع: «{nearby.name}». تأكد من تغيير lat و lng إذا كانت هذه نقطة جديدة.
                      </span>
                    </li>
                  )}
                  {result.warnings.map((w) => (
                    <li key={w} className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{w}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Key guide */}
          <aside aria-labelledby={`${statusId}-keys`} className="min-w-0 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 id={`${statusId}-keys`} className="text-sm font-semibold">
                المفاتيح ومعناها
              </h3>
              <button type="button" className={toolButton} onClick={() => copy('template')}>
                {copied === 'template' ? (
                  <Check className="h-4 w-4 text-[var(--color-success)]" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                {copied === 'template' ? 'تم النسخ' : 'نسخ القالب'}
              </button>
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
            <p className="text-xs text-[var(--color-text-secondary)]">
              أسماء المدن والأحياء تُطابق دون اعتبار «ال» والهمزات والتاء المربوطة. يمكن أيضًا لصق نقطة منسوخة من قائمة النقاط.
            </p>
          </aside>
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-[var(--color-border)] pt-4 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={apply}
            disabled={!result.ok}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-[var(--color-primary)] px-6 text-sm font-medium text-[var(--color-on-primary)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            تطبيق على النموذج
          </button>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="inline-flex min-h-10 items-center justify-center rounded-full border border-[var(--color-border)] px-6 text-sm text-[var(--color-text)] transition-colors hover:bg-[var(--color-background)]"
          >
            إلغاء
          </button>
          <p className="text-xs text-[var(--color-text-muted)] sm:ms-auto" dir="rtl">
            <kbd dir="ltr" className="font-mono">Ctrl + Enter</kbd> للتطبيق
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
