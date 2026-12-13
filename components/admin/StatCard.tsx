import type { LucideIcon } from 'lucide-react'

interface StatCardProps {
  title: string
  value: number
  description: string
  icon: LucideIcon
  /** Share of the total (0–100). Adds a chip and a mini progress bar. */
  percentage?: number
  /** The single highlighted card: accent tint and accent border. */
  highlight?: boolean
  /** Color of the icon chip; "success" is the only extra accent. */
  iconTone?: 'default' | 'success'
  /** Smaller card for the secondary metrics row. */
  compact?: boolean
}

export default function StatCard({
  title,
  value,
  description,
  icon: Icon,
  percentage,
  highlight = false,
  iconTone = 'default',
  compact = false,
}: StatCardProps) {
  const chip = highlight
    ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]'
    : iconTone === 'success'
      ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
      : 'bg-[var(--color-background)] text-[var(--color-text-secondary)]'

  return (
    <div
      className={`flex h-full flex-col rounded-[var(--radius-xl)] border p-6 ${
        compact ? 'min-h-32' : 'min-h-44'
      } ${
        highlight
          ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]'
          : 'border-[var(--color-border)] bg-[var(--color-surface)]'
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] ${chip}`}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="text-sm text-[var(--color-text-secondary)]">{title}</p>
      </div>

      <p
        className={`tnum mt-3 font-semibold leading-tight text-[var(--color-text)] ${
          compact ? 'text-2xl' : 'text-4xl'
        }`}
      >
        <bdi>{value}</bdi>
      </p>

      <div className="mt-auto pt-2">
        <p className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--color-text-secondary)]">
          {percentage !== undefined && (
            <bdi
              dir="ltr"
              className="tnum rounded-full bg-[var(--color-background)] px-2 text-[var(--color-text)]"
            >
              {percentage}%
            </bdi>
          )}
          <span>{description}</span>
        </p>
        {percentage !== undefined && (
          <div
            aria-hidden="true"
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--color-border)]"
          >
            <div
              className="h-full rounded-full bg-[var(--color-primary)]"
              style={{ width: `${percentage}%` }}
            />
          </div>
        )}
      </div>
    </div>
  )
}
