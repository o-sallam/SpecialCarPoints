'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Plus } from 'lucide-react'
import DataTable from '@/components/admin/DataTable'
import ConfirmModal from '@/components/admin/ConfirmModal'
import { ErrorState, ListPageSkeleton } from '@/components/admin/loaders'
import { useAdminFetch } from '@/lib/hooks/use-admin-fetch'

type Row = Record<string, unknown>

export default function AdminCitiesList() {
  const router = useRouter()
  const { data, loading, error, refresh, retry } = useAdminFetch<Row[]>('/api/cities')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const items = data ?? []

  async function handleDelete() {
    if (!deleteId) return
    setDeleting(true)
    const res = await fetch(`/api/cities/${deleteId}`, { method: 'DELETE' })
    setDeleting(false)
    setDeleteId(null)
    if (res.ok) {
      toast.success('تم حذف المنطقة')
    } else {
      const err = await res.json().catch(() => ({}))
      toast.error(err.error || 'تعذر حذف المنطقة')
    }
    refresh()
  }

  const columns = [
    { key: 'name', label: 'الاسم' },
    {
      key: 'type',
      label: 'النوع',
      render: (item: Row) => (
        <span className="text-[var(--color-text-secondary)]">{(item.type as string) || 'مدينة'}</span>
      ),
    },
  ]

  if (loading) return <ListPageSkeleton columns={columns.length} rows={5} />
  if (error) return <ErrorState message={error} onRetry={retry} />

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-text)]">المدن والمناطق</h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{items.length} منطقة مسجلة</p>
        </div>
        <button
          onClick={() => router.push('/admin/cities/new')}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--color-primary)] px-5 py-2.5 text-sm font-medium text-[var(--color-on-primary)] transition-opacity hover:opacity-90"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          إضافة منطقة
        </button>
      </div>

      <DataTable
        columns={columns}
        data={items}
        emptyMessage="لا توجد مدن أو مناطق بعد"
        onEdit={(item) => router.push(`/admin/cities/${item._id}`)}
        onDelete={(item) => setDeleteId(item._id as string)}
      />

      <ConfirmModal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="حذف المنطقة"
        message="هل أنت متأكد من حذف هذه المنطقة؟ لا يمكن الحذف إذا كانت مستخدمة في نقاط بيع أو أحياء."
        loading={deleting}
      />
    </div>
  )
}
