'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus, RotateCw } from 'lucide-react'

/** Header actions: last-updated time, refresh, and the add button. */
export default function DashboardActions({ generatedAt }: { generatedAt: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [time, setTime] = useState('')

  // Formatted after mount so it uses the viewer's time zone, not the server's.
  useEffect(() => {
    setTime(
      new Date(generatedAt).toLocaleTimeString('ar-SA-u-nu-latn', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    )
  }, [generatedAt])

  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-[13px] text-[var(--color-text-secondary)]">
        آخر تحديث: <bdi className="tnum">{time || '…'}</bdi>
      </p>
      <button
        type="button"
        onClick={() => startTransition(() => router.refresh())}
        disabled={pending}
        aria-label="تحديث البيانات"
        className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] transition hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)] active:scale-95 disabled:opacity-60"
      >
        <RotateCw className={`h-4 w-4 ${pending ? 'animate-spin' : ''}`} aria-hidden="true" />
      </button>
      <Link
        href="/admin/sales-points/new"
        className="inline-flex h-11 items-center gap-2 rounded-full bg-[var(--color-primary)] px-5 text-sm font-semibold text-[var(--color-on-primary)] transition hover:bg-[var(--color-primary-hover)] active:scale-[0.98]"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        إضافة نقطة بيع
      </Link>
    </div>
  )
}
