'use client'

import Link from 'next/link'
import { MapPin } from 'lucide-react'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

interface CityStats {
  cityName: string
  count: number
  percentage: number
}

interface CityDistributionProps {
  cities: CityStats[]
  /** How many cities have sales points, including those not shown. */
  totalCities: number
  totalPoints: number
}

export default function CityDistribution({ cities, totalCities, totalPoints }: CityDistributionProps) {
  return (
    <div className="h-full rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold text-[var(--color-text)]">
          توزيع نقاط البيع حسب المدينة
        </h2>
        {totalCities > cities.length && (
          <Link
            href="/admin/cities"
            className="shrink-0 text-sm text-[var(--color-primary)] hover:underline"
          >
            عرض الكل
          </Link>
        )}
      </div>

      {cities.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-background)] text-[var(--color-text-secondary)]">
            <MapPin className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="text-sm text-[var(--color-text-secondary)]">
            لا توجد نقاط بيع مرتبطة بمدن بعد
          </p>
          <Link href="/admin/sales-points" className="text-sm text-[var(--color-primary)] hover:underline">
            مراجعة نقاط البيع
          </Link>
        </div>
      ) : (
        <TooltipProvider delayDuration={100}>
          <ul className="space-y-1">
            {cities.map((city, index) => (
              <Tooltip key={city.cityName}>
                <TooltipTrigger asChild>
                  <li
                    tabIndex={0}
                    className="-mx-2 rounded-[var(--radius-md)] px-2 py-2 transition-colors hover:bg-[var(--color-primary-soft)]"
                  >
                    <p className="mb-2 flex items-baseline gap-2 text-sm">
                      <span className="text-[var(--color-text)]">{city.cityName}</span>
                      <bdi dir="ltr" className="tnum">
                        <span className="font-semibold text-[var(--color-text)]">{city.count}</span>{' '}
                        <span className="text-[13px] text-[var(--color-text-secondary)]">
                          ({city.percentage.toFixed(1)}%)
                        </span>
                      </bdi>
                    </p>
                    <div className="h-2 overflow-hidden rounded-full bg-[var(--color-border)]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${city.percentage}%`,
                          background:
                            index === 0
                              ? 'var(--color-primary)'
                              : 'color-mix(in srgb, var(--color-primary) 55%, transparent)',
                        }}
                      />
                    </div>
                  </li>
                </TooltipTrigger>
                <TooltipContent dir="rtl">
                  {city.cityName}: <bdi>{city.count}</bdi> نقطة بيع من <bdi>{totalPoints}</bdi>
                </TooltipContent>
              </Tooltip>
            ))}
          </ul>
        </TooltipProvider>
      )}
    </div>
  )
}
