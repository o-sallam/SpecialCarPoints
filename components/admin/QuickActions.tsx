import Link from 'next/link'
import { ChevronLeft, ListChecks, Plus, Settings, type LucideIcon } from 'lucide-react'

interface Action {
  href: string
  label: string
  icon: LucideIcon
  primary?: boolean
}

const actions: Action[] = [
  { href: '/admin/sales-points/new', label: 'إضافة نقطة بيع جديدة', icon: Plus, primary: true },
  { href: '/admin/sales-points', label: 'عرض جميع نقاط البيع', icon: ListChecks },
  { href: '/admin/settings', label: 'إعدادات الموقع', icon: Settings },
]

export default function QuickActions() {
  return (
    <div className="h-full rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
      <h2 className="mb-4 text-lg font-semibold text-[var(--color-text)]">إجراءات سريعة</h2>

      <div className="grid grid-cols-1 gap-3">
        {actions.map(({ href, label, icon: Icon, primary }) => (
          <Link
            key={href}
            href={href}
            className={`group flex min-h-12 items-center gap-3 rounded-[var(--radius-md)] border px-4 py-2 transition focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] active:scale-[0.99] ${
              primary
                ? 'border-transparent bg-[var(--color-primary)] text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]'
            }`}
          >
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] ${
                primary ? 'bg-white/20' : 'bg-[var(--color-background)]'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="flex-1 text-sm font-medium">{label}</span>
            <ChevronLeft
              className="h-4 w-4 opacity-60 transition-transform group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        ))}
      </div>
    </div>
  )
}
