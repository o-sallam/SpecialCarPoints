import { TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react'

type ColorScheme = 'default' | 'primary' | 'success' | 'warning'

interface StatCardProps {
  title: string
  value: number | string
  description?: string
  icon?: LucideIcon
  trend?: {
    value: number
    isPositive: boolean
  }
  colorScheme?: ColorScheme
}

// Card tint + icon chip per scheme. Built from the design tokens so both themes work.
const schemes: Record<ColorScheme, { card: string; chip: string }> = {
  default: {
    card: 'border-[var(--color-border)] bg-[var(--color-surface)]',
    chip: 'bg-[var(--color-background)] text-[var(--color-text-secondary)]',
  },
  primary: {
    card: 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]',
    chip: 'bg-[var(--color-primary)] text-white',
  },
  success: {
    card: 'border-[var(--color-success)] bg-[var(--color-success-soft)]',
    chip: 'bg-[var(--color-success)] text-white',
  },
  warning: {
    card: 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]',
    chip: 'bg-[var(--color-accent)] text-white',
  },
}

export default function StatCard({
  title,
  value,
  description,
  icon: Icon,
  trend,
  colorScheme = 'default',
}: StatCardProps) {
  const scheme = schemes[colorScheme]

  return (
    <div
      className={`rounded-[var(--radius-lg)] border-2 p-6 transition-shadow hover:shadow-lg ${scheme.card}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-[var(--color-text-secondary)]">{title}</p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-[var(--color-text)]">{value}</p>
        </div>
        {Icon && (
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] ${scheme.chip}`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        )}
      </div>

      {(description || trend) && (
        <div className="mt-4 flex items-center justify-between gap-2 text-xs text-[var(--color-text-secondary)]">
          {description && <p>{description}</p>}
          {trend && (
            <span
              className={`inline-flex items-center gap-1 font-medium ${
                trend.isPositive ? 'text-[var(--color-success)]' : 'text-[var(--color-error)]'
              }`}
            >
              {trend.isPositive ? (
                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {Math.abs(trend.value)}%
            </span>
          )}
        </div>
      )}
    </div>
  )
}
