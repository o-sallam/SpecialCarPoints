'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Download, Upload } from 'lucide-react'
import ConfirmModal from '@/components/admin/ConfirmModal'
import { FormSkeleton } from '@/components/admin/loaders'

interface SettingsData {
  storeName: string
  storeUrl: string
  storeDescription: string
}

interface PendingRestore {
  /** Raw file contents, sent as-is to the server after confirmation. */
  text: string
  counts: { sales: number; cities: number; neighborhoods: number }
}

export default function AdminSettings() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState<SettingsData>({
    storeName: '',
    storeUrl: '',
    storeDescription: '',
  })
  const [downloading, setDownloading] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [pendingRestore, setPendingRestore] = useState<PendingRestore | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const loadSettings = useCallback(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then((data) => {
        if (data.storeName) {
          setForm({
            storeName: data.storeName,
            storeUrl: data.storeUrl,
            storeDescription: data.storeDescription,
          })
        }
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadSettings()
  }, [loadSettings])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSaving(true)

    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })

      if (res.ok) {
        router.refresh()
      } else {
        const data = await res.json()
        setError(data.error || 'Failed to save')
      }
    } catch {
      setError('An error occurred')
    } finally {
      setSaving(false)
    }
  }

  async function handleDownloadBackup() {
    setDownloading(true)
    try {
      const res = await fetch('/api/backup', { cache: 'no-store' })
      if (!res.ok) throw new Error(`Backup download failed: ${res.status}`)

      const filename =
        res.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] ?? 'special-car-backup.json'
      const url = URL.createObjectURL(await res.blob())
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success('تم تنزيل النسخة الاحتياطية')
    } catch {
      toast.error('تعذر تنزيل النسخة الاحتياطية')
    } finally {
      setDownloading(false)
    }
  }

  async function handleBackupFileChosen(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // lets the same file be picked again later
    if (!file) return

    const text = await file.text()
    let parsed: { format?: unknown; collections?: Record<string, unknown> }
    try {
      parsed = JSON.parse(text)
    } catch {
      toast.error('الملف ليس ملف JSON صالحًا')
      return
    }
    if (parsed?.format !== 'special-car-backup') {
      toast.error('الملف ليس نسخة احتياطية من Special Car')
      return
    }

    const cols = parsed.collections ?? {}
    const countOf = (name: string) => {
      const docs = cols[name]
      return Array.isArray(docs) ? docs.length : 0
    }
    setPendingRestore({
      text,
      counts: {
        sales: countOf('sales_points'),
        cities: countOf('cities'),
        neighborhoods: countOf('neighborhoods'),
      },
    })
  }

  async function handleRestoreBackup() {
    if (!pendingRestore) return
    setRestoring(true)
    try {
      const res = await fetch('/api/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: pendingRestore.text,
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        toast.success('تمت استعادة البيانات بنجاح')
        loadSettings()
      } else {
        toast.error(data.error || 'تعذرت استعادة النسخة الاحتياطية')
      }
    } catch {
      toast.error('تعذرت استعادة النسخة الاحتياطية')
    } finally {
      setRestoring(false)
      setPendingRestore(null)
    }
  }

  if (loading) {
    return <FormSkeleton fields={3} />
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-[var(--color-text)] mb-6">الإعدادات</h1>

      <form onSubmit={handleSubmit} className="max-w-xl space-y-4">
        <div>
          <label className="block text-sm font-medium text-[var(--color-text)] mb-1">اسم المتجر</label>
          <input
            type="text"
            value={form.storeName}
            onChange={(e) => setForm((p) => ({ ...p, storeName: e.target.value }))}
            className="w-full px-4 py-2.5 rounded-full border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-text)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-[var(--color-text)] mb-1">رابط المتجر</label>
          <input
            type="url"
            value={form.storeUrl}
            onChange={(e) => setForm((p) => ({ ...p, storeUrl: e.target.value }))}
            className="w-full px-4 py-2.5 rounded-full border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-text)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-[var(--color-text)] mb-1">وصف المتجر</label>
          <textarea
            value={form.storeDescription}
            onChange={(e) => setForm((p) => ({ ...p, storeDescription: e.target.value }))}
            rows={3}
            className="w-full px-4 py-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-text)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            required
          />
        </div>

        {error && <p className="text-sm text-red-500">{error}</p>}

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          {saving ? 'جاري الحفظ...' : 'حفظ'}
        </button>
      </form>

      <section className="max-w-xl mt-10 pt-8 border-t border-[var(--color-border)]">
        <h2 className="text-lg font-bold text-[var(--color-text)] mb-2">النسخ الاحتياطي</h2>
        <p className="text-sm text-[var(--color-text-secondary)] mb-4">
          نزّل نسخة كاملة من جميع البيانات (المدن والمناطق، الأحياء، نقاط البيع، الإعدادات) كملف JSON، أو استعد
          البيانات من نسخة سابقة. الاستعادة تستبدل جميع البيانات الحالية.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleDownloadBackup}
            disabled={downloading || restoring}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {downloading ? 'جاري التنزيل...' : 'تنزيل نسخة احتياطية'}
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={downloading || restoring}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full border border-[var(--color-border)] text-[var(--color-text)] font-medium hover:bg-[var(--color-background)] transition-colors disabled:opacity-50"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            استعادة من نسخة احتياطية
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleBackupFileChosen}
          />
        </div>
      </section>

      <ConfirmModal
        isOpen={pendingRestore !== null}
        onClose={() => setPendingRestore(null)}
        onConfirm={handleRestoreBackup}
        title="استعادة من نسخة احتياطية"
        message={
          pendingRestore
            ? `سيتم استبدال جميع البيانات الحالية بمحتوى هذه النسخة: ${pendingRestore.counts.sales} نقطة بيع، ${pendingRestore.counts.cities} مدينة ومنطقة، ${pendingRestore.counts.neighborhoods} حي. لا يمكن التراجع عن هذا الإجراء إلا باستعادة نسخة أخرى. هل تريد المتابعة؟`
            : ''
        }
        loading={restoring}
        confirmLabel="استعادة"
        loadingLabel="جاري الاستعادة..."
      />
    </div>
  )
}
