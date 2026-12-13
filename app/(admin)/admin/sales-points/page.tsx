'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Plus, Search, Star } from 'lucide-react'
import DataTable from '@/components/admin/DataTable'
import ConfirmModal from '@/components/admin/ConfirmModal'
import { ErrorState, ListPageSkeleton } from '@/components/admin/loaders'
import { Switch } from '@/components/ui/switch'
import { useAdminFetch } from '@/lib/hooks/use-admin-fetch'

type Row = Record<string, unknown>

// Fields the search box matches against (all display strings from the API).
const SEARCH_KEYS = ['displayName', 'cityName', 'neighborhoodName', 'extraLabel']

export default function AdminSalesPointsList() {
  const router = useRouter()
  const { data, setData, loading, error, refresh, retry } = useAdminFetch<Row[]>('/api/sales-points')
  const [query, setQuery] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const items = data ?? []

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((item) =>
      SEARCH_KEYS.some((key) => String(item[key] ?? '').toLowerCase().includes(q)),
    )
  }, [items, query])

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
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                visible
                  ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
                  : 'bg-[var(--color-background)] text-[var(--color-text-secondary)]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                  visible ? 'bg-[var(--color-success)]' : 'bg-[var(--color-text-muted)]'
                }`}
              />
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
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-accent)]">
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

  const countText = query
    ? `${filtered.length} من ${items.length}`
    : `${items.length} نقطة بيع مسجلة`

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-text)]">نقاط البيع</h1>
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
            onClick={() => router.push('/admin/sales-points/new')}
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[var(--color-primary)] px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            إضافة نقطة بيع
          </button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        emptyMessage={query ? 'لا توجد نتائج مطابقة للبحث' : 'لا توجد نقاط بيع بعد'}
        onEdit={(item) => router.push(`/admin/sales-points/${item._id}`)}
        onDelete={(item) => setDeleteId(item._id as string)}
      />

      <ConfirmModal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="حذف نقطة بيع"
        message="هل أنت متأكد من حذف نقطة البيع هذه؟"
        loading={deleting}
      />
    </div>
  )
}
