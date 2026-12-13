'use client'

import { useMemo } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Inbox } from 'lucide-react'
import SalesPointForm, { type SalesPointData } from '@/components/admin/SalesPointForm'
import { ErrorState, FormSkeleton } from '@/components/admin/loaders'
import { useAdminFetch } from '@/lib/hooks/use-admin-fetch'
import { normalizePointType } from '@/lib/point-type'

const defaultSocial: SalesPointData['socialLinks'] = {
  x: '',
  facebook: '',
  whatsapp: '',
  linkedin: '',
  email: '',
  messenger: '',
  snapchat: '',
}

// The [id] GET returns the raw document. ObjectIds arrive as hex strings.
interface SalesPointRecord {
  cityId?: string
  neighborhoodId?: string | null
  extraLabel?: string | null
  googleMapUrl?: string
  vip?: boolean
  type?: string
  active?: boolean
  lat?: number | null
  lng?: number | null
  socialLinks?: SalesPointData['socialLinks']
}

export default function EditSalesPointPage() {
  const params = useParams()
  const router = useRouter()
  const { data: record, loading, error, notFound, retry } = useAdminFetch<SalesPointRecord>(
    `/api/sales-points/${params.id}`,
  )

  // Map the record onto the fields the form edits.
  const initialData = useMemo<SalesPointData | null>(() => {
    if (!record) return null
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
      socialLinks: record.socialLinks || { ...defaultSocial },
    }
  }, [record])

  async function handleSubmit(data: SalesPointData) {
    const res = await fetch(`/api/sales-points/${params.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })

    if (res.ok) {
      toast.success('تم تحديث نقطة البيع بنجاح')
      router.push('/admin/sales-points')
      router.refresh()
    } else {
      const err = await res.json()
      toast.error(err.error || 'تعذر تحديث نقطة البيع')
      throw new Error(err.error || 'Failed to update')
    }
  }

  if (loading) return <FormSkeleton fields={7} />
  if (notFound) {
    return <ErrorState icon={Inbox} title="نقطة البيع غير موجودة" message="ربما تم حذفها." />
  }
  if (error || !initialData) {
    return <ErrorState message={error ?? undefined} onRetry={retry} />
  }

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-[var(--color-text)]">تعديل نقطة البيع</h1>
      <SalesPointForm initialData={initialData} onSubmit={handleSubmit} isEditing />
    </div>
  )
}
