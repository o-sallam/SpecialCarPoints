'use client'

import { useMemo } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Inbox } from 'lucide-react'
import NeighborhoodForm, { type NeighborhoodFormData } from '@/components/admin/NeighborhoodForm'
import { ErrorState, FormSkeleton } from '@/components/admin/loaders'
import { useAdminFetch } from '@/lib/hooks/use-admin-fetch'

interface NeighborhoodRecord {
  name?: string
  cityId?: string
}

export default function EditNeighborhoodPage() {
  const params = useParams()
  const router = useRouter()
  const { data: record, loading, error, notFound, retry } = useAdminFetch<NeighborhoodRecord>(
    `/api/neighborhoods/${params.id}`,
  )

  const initialData = useMemo<NeighborhoodFormData | null>(() => {
    if (!record?.name || !record?.cityId) return null
    return { name: record.name, cityId: record.cityId }
  }, [record])

  async function handleSubmit(data: NeighborhoodFormData) {
    const res = await fetch(`/api/neighborhoods/${params.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })

    if (res.ok) {
      toast.success('تم تحديث الحي بنجاح')
      router.push('/admin/neighborhoods')
      router.refresh()
    } else {
      const err = await res.json()
      toast.error(err.error || 'تعذر تحديث الحي')
      throw new Error(err.error || 'Failed to update')
    }
  }

  if (loading) return <FormSkeleton fields={2} />
  if (notFound) return <ErrorState icon={Inbox} title="الحي غير موجود" message="ربما تم حذفه." />
  if (error) return <ErrorState message={error} onRetry={retry} />
  if (!initialData) return <ErrorState icon={Inbox} title="الحي غير موجود" />

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-[var(--color-text)]">تعديل الحي</h1>
      <NeighborhoodForm initialData={initialData} onSubmit={handleSubmit} isEditing />
    </div>
  )
}
