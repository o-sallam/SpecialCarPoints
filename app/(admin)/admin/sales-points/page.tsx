'use client'

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Braces, Check, FileJson, Plus, Search, Star, X } from 'lucide-react'
import DataTable from '@/components/admin/DataTable'
import ConfirmModal from '@/components/admin/ConfirmModal'
import PointTypeBadge from '@/components/admin/PointTypeBadge'
import { ErrorState, ListPageSkeleton, Spinner } from '@/components/admin/loaders'
import { Switch } from '@/components/ui/switch'
import { useAdminFetch } from '@/lib/hooks/use-admin-fetch'
import { copyText } from '@/lib/clipboard'
import { formatJson, recordToFormValues, toPointJson } from '@/lib/point-json'
import {
  countByType,
  matchesTypeFilter,
  normalizePointType,
  POINT_TYPE_LABELS,
  POINT_TYPES,
  type PointType,
} from '@/lib/point-type'

type Row = Record<string, unknown>

// The JSON import dialog loads only when opened.
const PointJsonDialog = dynamic(() => import('@/components/admin/PointJsonDialog'), { ssr: false })

// Fields the search box matches against (all display strings from the API).
const SEARCH_KEYS = ['displayName', 'cityName', 'neighborhoodName', 'extraLabel']

// Type filter: نقاط بيع and مغاسل include points that are both, like the public filter.
type AdminTypeFilter = 'all' | PointType
const TYPE_FILTER_OPTIONS: { id: AdminTypeFilter; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'sale_point', label: 'نقاط بيع' },
  { id: 'car_wash', label: 'مغاسل' },
  { id: 'both', label: 'الاثنين' },
]

export default function AdminSalesPointsList() {
  const router = useRouter()
  const { data, setData, loading, error, refresh, retry } = useAdminFetch<Row[]>('/api/sales-points')
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<AdminTypeFilter>('all')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [bulkType, setBulkType] = useState<PointType>('car_wash')
  const [confirmBulk, setConfirmBulk] = useState(false)
  const [bulkSaving, setBulkSaving] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [importOpen, setImportOpen] = useState(false)

  const items = data ?? []

  const searched = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((item) =>
      SEARCH_KEYS.some((key) => String(item[key] ?? '').toLowerCase().includes(q)),
    )
  }, [items, query])

  // Counts follow the search, so each option shows what selecting it returns.
  const counts = useMemo(
    () => countByType(searched.map((item) => ({ type: normalizePointType(item.type) }))),
    [searched],
  )
  const countFor = (id: AdminTypeFilter) =>
    id === 'all' ? counts.all : id === 'both' ? counts.exact.both : counts[id]

  const filtered = useMemo(
    () =>
      typeFilter === 'all'
        ? searched
        : searched.filter((item) => matchesTypeFilter(normalizePointType(item.type), typeFilter)),
    [searched, typeFilter],
  )

  // Bulk actions apply to selected rows that are still visible.
  const visibleSelected = filtered.filter((item) => selected.has(String(item._id)))

  async function handleDelete() {
    if (!deleteId) return
    setDeleting(true)
    const res = await fetch(`/api/sales-points/${deleteId}`, { method: 'DELETE' })
    setDeleting(false)
    setDeleteId(null)
    if (res.ok) toast.success('تم حذف نقطة البيع')
    else toast.error('تعذر حذف نقطة البيع')
    refresh()
  }

  async function handleBulkType() {
    const ids = visibleSelected.map((item) => String(item._id))
    setBulkSaving(true)
    const res = await fetch('/api/sales-points', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids, type: bulkType }),
    })
    setBulkSaving(false)
    setConfirmBulk(false)
    if (res.ok) {
      toast.success(`تم تغيير نوع ${ids.length} نقطة إلى «${POINT_TYPE_LABELS[bulkType]}»`)
      setSelected(new Set())
      refresh()
    } else {
      toast.error('تعذر تغيير النوع')
    }
  }

  // Copy a point as JSON (same keys as the form's JSON import), ready to paste
  // into "إدخال عبر JSON" on the new-point page. The list row has the names;
  // the full record adds the social links.
  async function handleCopyJson(item: Row) {
    const id = String(item._id)
    try {
      const res = await fetch(`/api/sales-points/${id}`)
      if (!res.ok) throw new Error()
      const values = recordToFormValues(await res.json())
      const cities = values.cityId ? [{ _id: values.cityId, name: String(item.cityName ?? '') }] : []
      const neighborhoods =
        values.neighborhoodId && item.neighborhoodName
          ? [{ _id: values.neighborhoodId, name: String(item.neighborhoodName), cityId: values.cityId }]
          : []
      const ok = await copyText(formatJson(toPointJson(values, cities, neighborhoods)))
      if (!ok) throw new Error()
      setCopiedId(id)
      window.setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1600)
      toast.success('تم نسخ بيانات النقطة بصيغة JSON')
    } catch {
      toast.error('تعذر نسخ بيانات النقطة')
    }
  }

  // Flip the `active` visibility flag without leaving the list. Optimistic
  // local update so the switch reflects immediately; reverts on failure.
  async function handleToggleActive(id: string, value: boolean) {
    const prev = data
    setData((cur) => (cur ?? []).map((item) => (item._id === id ? { ...item, active: value } : item)))
    const res = await fetch(`/api/sales-points/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: value }),
    })
    if (res.ok) {
      toast.success(value ? 'تم إظهار نقطة البيع' : 'تم إخفاء نقطة البيع')
    } else {
      setData(prev)
      toast.error('تعذر تحديث حالة نقطة البيع')
    }
  }

  const columns = [
    {
      key: 'displayName',
      label: 'الاسم',
      render: (item: Row) => (
        <Link
          href={`/admin/sales-points/${item._id}`}
          className="font-medium text-[var(--color-primary)] hover:underline"
        >
          {(item.displayName as string) || '—'}
        </Link>
      ),
    },
    {
      key: 'type',
      label: 'النوع',
      render: (item: Row) => <PointTypeBadge type={item.type} />,
    },
    {
      key: 'cityName',
      label: 'المدينة',
      render: (item: Row) => (
        <span className="text-[var(--color-text)]">{(item.cityName as string) || '—'}</span>
      ),
    },
    {
      key: 'neighborhoodName',
      label: 'الحي',
      render: (item: Row) => (
        <span className="text-[var(--color-text-secondary)]">
          {(item.neighborhoodName as string) || (item.extraLabel as string) || '—'}
        </span>
      ),
    },
    {
      key: 'active',
      label: 'الحالة',
      render: (item: Row) => {
        const visible = item.active !== false
        return (
          <div className="flex items-center gap-3">
            <Switch
              checked={visible}
              onCheckedChange={(v) => handleToggleActive(item._id as string, v)}
              aria-label={visible ? 'إخفاء نقطة البيع' : 'إظهار نقطة البيع'}
            />
            <span className={`status-pill ${visible ? 'status-success' : 'status-danger'}`}>
              {visible ? 'ظاهرة' : 'مخفية'}
            </span>
          </div>
        )
      },
    },
    {
      key: 'vip',
      label: 'VIP',
      render: (item: Row) =>
        item.vip ? (
          <span className="status-pill status-warning">
            <Star className="h-3 w-3 fill-current" aria-hidden="true" />
            VIP
          </span>
        ) : (
          <span className="text-[var(--color-text-muted)]">—</span>
        ),
    },
  ]

  if (loading) return <ListPageSkeleton columns={columns.length} rows={6} />
  if (error) return <ErrorState message={error} onRetry={retry} />

  const narrowed = query || typeFilter !== 'all'
  const countText = narrowed ? `${filtered.length} من ${items.length}` : `${items.length} نقطة مسجلة`

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-text)]">نقاط البيع والمغاسل</h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{countText}</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <label className="relative w-full sm:w-72">
            <span className="sr-only">بحث في نقاط البيع</span>
            <Search
              className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث بالاسم أو المدينة أو الحي"
              className="w-full rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] py-2.5 ps-10 pe-4 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            />
          </label>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
          >
            <FileJson className="h-4 w-4" aria-hidden="true" />
            استيراد JSON
          </button>
          <button
            onClick={() => router.push('/admin/sales-points/new')}
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[var(--color-primary)] px-5 py-2.5 text-sm font-medium text-[var(--color-on-primary)] transition-opacity hover:opacity-90"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            إضافة نقطة
          </button>
        </div>
      </div>

      {/* Type filter */}
      <div
        role="radiogroup"
        aria-label="تصفية حسب النوع"
        className="mb-4 inline-flex flex-wrap gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] p-1"
      >
        {TYPE_FILTER_OPTIONS.map((opt) => {
          const on = typeFilter === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setTypeFilter(opt.id)}
              className={`inline-flex min-h-9 items-center gap-2 rounded-full px-4 text-sm transition-colors ${
                on
                  ? 'bg-[var(--color-primary)] font-semibold text-[var(--color-on-primary)]'
                  : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-background)] hover:text-[var(--color-text)]'
              }`}
            >
              {opt.label}
              <span className="tnum text-xs">{countFor(opt.id)}</span>
            </button>
          )
        })}
      </div>

      {/* Bulk action bar */}
      {visibleSelected.length > 0 && (
        <div
          role="region"
          aria-label="إجراءات جماعية"
          className="mb-4 flex flex-wrap items-center gap-3 rounded-[var(--radius-lg)] border border-[var(--color-primary)] bg-[var(--color-primary-soft)] px-4 py-3"
        >
          <p className="text-sm font-semibold text-[var(--color-text)]">
            تم تحديد <bdi className="tnum">{visibleSelected.length}</bdi>
          </p>
          <label className="flex items-center gap-2 text-sm text-[var(--color-text)]">
            تغيير النوع إلى
            <select
              value={bulkType}
              onChange={(e) => setBulkType(e.target.value as PointType)}
              className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm text-[var(--color-text)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            >
              {POINT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {POINT_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => setConfirmBulk(true)}
            disabled={bulkSaving}
            className="inline-flex min-h-9 items-center gap-2 rounded-full bg-[var(--color-primary)] px-4 text-sm font-semibold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)] disabled:opacity-60"
          >
            {bulkSaving && <Spinner />}
            تطبيق
          </button>
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="ms-auto inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            إلغاء التحديد
          </button>
        </div>
      )}

      <DataTable
        columns={columns}
        data={filtered}
        emptyMessage={narrowed ? 'لا توجد نتائج مطابقة' : 'لا توجد نقاط بعد'}
        onEdit={(item) => router.push(`/admin/sales-points/${item._id}`)}
        onDelete={(item) => setDeleteId(item._id as string)}
        renderActions={(item) => (
          <button
            type="button"
            onClick={() => handleCopyJson(item)}
            aria-label={`نسخ بيانات ${String(item.displayName ?? 'النقطة')} بصيغة JSON`}
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-background)] hover:text-[var(--color-text)]"
          >
            {copiedId === String(item._id) ? (
              <Check className="h-3.5 w-3.5 text-[var(--color-success)]" aria-hidden="true" />
            ) : (
              <Braces className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            JSON
          </button>
        )}
        selectedIds={selected}
        onSelectionChange={setSelected}
        rowLabel={(item) => String(item.displayName ?? '')}
      />

      {importOpen && (
        <PointJsonDialog open mode="import" onOpenChange={setImportOpen} onImported={() => refresh()} />
      )}

      <ConfirmModal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="حذف نقطة بيع"
        message="هل أنت متأكد من حذف نقطة البيع هذه؟"
        loading={deleting}
      />

      <ConfirmModal
        isOpen={confirmBulk}
        onClose={() => setConfirmBulk(false)}
        onConfirm={handleBulkType}
        title="تغيير النوع"
        message={`سيتم تغيير نوع ${visibleSelected.length} نقطة إلى «${POINT_TYPE_LABELS[bulkType]}».`}
        confirmLabel="تغيير النوع"
        loadingLabel="جاري التغيير…"
        loading={bulkSaving}
        tone="primary"
      />
    </div>
  )
}
