'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Plus, Star } from 'lucide-react'
import DataTable from '@/components/admin/DataTable'
import ConfirmModal from '@/components/admin/ConfirmModal'
import { Switch } from '@/components/ui/switch'

export default function AdminSalesPointsList() {
  const router = useRouter()
  const [data, setData] = useState<Record<string, unknown>[]>([])
  const [loading, setLoading] = useState(true)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const fetchData = useCallback(async () => {
    const pointsRes = await fetch('/api/sales-points')
    const points = await pointsRes.json()
    setData(Array.isArray(points) ? points : [])
    setLoading(false)
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  async function handleDelete() {
    if (!deleteId) return
    setDeleting(true)
    const res = await fetch(`/api/sales-points/${deleteId}`, { method: 'DELETE' })
    setDeleting(false)
    setDeleteId(null)
    if (res.ok) toast.success('تم حذف نقطة البيع')
    else toast.error('تعذر حذف نقطة البيع')
    fetchData()
  }

  // Flip the `active` visibility flag without leaving the list. Optimistic
  // local update so the switch reflects immediately; reverts on failure.
  async function handleToggleActive(id: string, value: boolean) {
    const prev = data
    setData((cur) =>
      cur.map((item) => (item._id === id ? { ...item, active: value } : item)),
    )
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
      render: (item: Record<string, unknown>) => (
        <span className="font-medium">{(item.displayName as string) || '—'}</span>
      ),
    },
    { key: 'cityName', label: 'المدينة' },
    {
      key: 'neighborhoodName',
      label: 'الحي',
      render: (item: Record<string, unknown>) => (
        <span className="text-[var(--color-text-secondary)]">
          {(item.neighborhoodName as string) || (item.extraLabel as string) || '—'}
        </span>
      ),
    },
    {
      key: 'active',
      label: 'الحالة',
      render: (item: Record<string, unknown>) => {
        const visible = item.active !== false
        return (
          <div className="flex items-center gap-3">
            <Switch
              checked={visible}
              onCheckedChange={(v) => handleToggleActive(item._id as string, v)}
              aria-label={visible ? 'إخفاء نقطة البيع' : 'إظهار نقطة البيع'}
            />
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                visible ? 'text-[var(--color-success)]' : 'text-[var(--color-text-secondary)]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  visible ? 'bg-[var(--color-success)]' : 'bg-[var(--color-text-muted)]'
                }`}
                aria-hidden="true"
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
      render: (item: Record<string, unknown>) =>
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

  if (loading) {
    return <div className="text-center py-12 text-[var(--color-text-secondary)]">جاري التحميل...</div>
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-text)]">نقاط البيع</h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            {data.length} نقطة بيع مسجلة
          </p>
        </div>
        <button
          onClick={() => router.push('/admin/sales-points/new')}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--color-primary)] px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          إضافة نقطة بيع
        </button>
      </div>

      <DataTable
        columns={columns}
        data={data}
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
