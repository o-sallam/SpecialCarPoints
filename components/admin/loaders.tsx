import type { ReactNode } from 'react'
import { LoaderCircle, RotateCw, TriangleAlert, type LucideIcon } from 'lucide-react'

/*
 * Loading and error UI for the admin panel. Skeletons copy each page's real
 * layout, so content appears in place without the page jumping.
 */

/** One animated placeholder block. The shimmer runs on a ::before pseudo-element. */
export function SkeletonBar({ className = '' }: { className?: string }) {
  // Give the block a default radius only when the caller didn't pick one.
  const hasRadius = /(^|\s)rounded/.test(className)
  return (
    <span
      aria-hidden="true"
      className={`relative block overflow-hidden bg-[var(--color-border)] before:absolute before:inset-0 before:-translate-x-full before:animate-shimmer before:bg-gradient-to-r before:from-transparent before:via-white/50 before:to-transparent dark:before:via-white/10 ${
        hasRadius ? '' : 'rounded-[var(--radius-sm)]'
      } ${className}`}
    />
  )
}

/** Wraps a loading area so screen readers announce it once, and mark it busy. */
export function LoadingRegion({
  children,
  className = '',
  label = 'جاري التحميل…',
}: {
  children: ReactNode
  className?: string
  label?: string
}) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}

/** Small inline spinner, for buttons and inline actions. */
export function Spinner({ className = '' }: { className?: string }) {
  return <LoaderCircle aria-hidden="true" className={`h-4 w-4 animate-spin ${className}`} />
}

interface TableSkeletonProps {
  columns?: number
  rows?: number
  hasActions?: boolean
}

/** Table placeholder with the same border, header band and row rhythm as DataTable. */
export function TableSkeleton({ columns = 5, rows = 6, hasActions = true }: TableSkeletonProps) {
  const total = columns + (hasActions ? 1 : 0)
  const grid = { gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }
  const widths = ['w-3/4', 'w-1/2', 'w-2/3', 'w-2/5', 'w-3/5']

  return (
    <div className="rounded-[var(--radius-lg)] bg-[var(--color-background)] p-2">
      <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="min-w-[640px]">
        <div
          className="grid border-b border-[var(--color-border)] bg-[var(--color-background)]"
          style={grid}
        >
          {Array.from({ length: total }, (_, c) => (
            <div key={c} className="px-4 py-3">
              <SkeletonBar className="h-3 w-16" />
            </div>
          ))}
        </div>
        {Array.from({ length: rows }, (_, r) => (
          <div key={r} className="grid border-b border-[var(--color-border)] last:border-b-0" style={grid}>
            {Array.from({ length: total }, (_, c) => {
              const isAction = hasActions && c === total - 1
              return (
                <div key={c} className="px-4 py-4">
                  {isAction ? (
                    <SkeletonBar className="h-7 w-24 rounded-full" />
                  ) : (
                    <SkeletonBar className={`h-4 ${widths[(r + c) % widths.length]}`} />
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>
      </div>
    </div>
  )
}

/** Full list page: title, count, search/action bar, then the table. */
export function ListPageSkeleton({ columns = 4, rows = 6, hasActions = true }: TableSkeletonProps) {
  return (
    <LoadingRegion label="جاري تحميل البيانات…" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <SkeletonBar className="h-7 w-40" />
          <SkeletonBar className="h-4 w-28" />
        </div>
        <SkeletonBar className="h-10 w-44 rounded-full" />
      </div>
      <TableSkeleton columns={columns} rows={rows} hasActions={hasActions} />
    </LoadingRegion>
  )
}

/** Edit or create form: title, labelled fields, submit button. */
export function FormSkeleton({ fields = 4 }: { fields?: number }) {
  return (
    <LoadingRegion label="جاري تحميل النموذج…" className="max-w-xl space-y-6">
      <SkeletonBar className="h-8 w-56" />
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="space-y-2">
          <SkeletonBar className="h-4 w-24" />
          <SkeletonBar className="h-11 w-full rounded-full" />
        </div>
      ))}
      <SkeletonBar className="h-11 w-32 rounded-full" />
    </LoadingRegion>
  )
}

/** Dashboard placeholder, matching the stat rows, chart panel and activity lists. */
export function DashboardSkeleton() {
  return (
    <LoadingRegion label="جاري تحميل لوحة التحكم…" className="space-y-8">
      <div className="space-y-2">
        <SkeletonBar className="h-8 w-48" />
        <SkeletonBar className="h-4 w-72" />
      </div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <SkeletonBar key={i} className="h-36 rounded-[var(--radius-lg)]" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <SkeletonBar key={i} className="h-28 rounded-[var(--radius-lg)]" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <SkeletonBar className="h-80 rounded-[var(--radius-lg)] lg:col-span-2" />
        <SkeletonBar className="h-80 rounded-[var(--radius-lg)]" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SkeletonBar className="h-64 rounded-[var(--radius-lg)]" />
        <SkeletonBar className="h-64 rounded-[var(--radius-lg)]" />
      </div>
    </LoadingRegion>
  )
}

/** Generic page placeholder, used by the admin route-level loading file. */
export function PageSkeleton() {
  return (
    <LoadingRegion className="space-y-6">
      <div className="space-y-2">
        <SkeletonBar className="h-7 w-48" />
        <SkeletonBar className="h-4 w-72" />
      </div>
      <SkeletonBar className="h-96 w-full rounded-[var(--radius-lg)]" />
    </LoadingRegion>
  )
}

interface ErrorStateProps {
  title?: string
  message?: string
  icon?: LucideIcon
  onRetry?: () => void
}

/** Error or not-found panel with an optional retry action. */
export function ErrorState({
  title = 'تعذر تحميل البيانات',
  message,
  icon: Icon = TriangleAlert,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-14 text-center"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-error-soft)] text-[var(--color-error)]">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <div>
        <p className="font-semibold text-[var(--color-text)]">{title}</p>
        {message && <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{message}</p>}
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-text)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
        >
          <RotateCw className="h-4 w-4" aria-hidden="true" />
          إعادة المحاولة
        </button>
      )}
    </div>
  )
}
