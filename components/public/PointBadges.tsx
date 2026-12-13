import { Droplet, Star, Store } from 'lucide-react'
import { isCarWash, isSalePoint, type PointType } from '@/lib/point-type'

/*
 * Type and tier markers for the public pages. Colours come from the public
 * tokens: sale point blue, car wash teal, VIP gold.
 */

/** Square icon tile at the start of a card; VIP adds a gold star on its corner. */
export function PointTypeTile({ type, vip, size = 'md' }: { type: PointType; vip: boolean; size?: 'md' | 'lg' }) {
  const box = size === 'lg' ? 'h-12 w-12' : 'h-10 w-10'
  const both = type === 'both'
  return (
    <span className={`relative flex ${box} shrink-0 items-center justify-center rounded-[var(--radius-md)]`}>
      <span
        aria-hidden
        className="absolute inset-0 rounded-[var(--radius-md)]"
        style={{
          background: both
            ? 'linear-gradient(135deg, var(--color-sale-soft) 50%, var(--color-wash-soft) 50%)'
            : type === 'car_wash'
              ? 'var(--color-wash-soft)'
              : 'var(--color-sale-soft)',
        }}
      />
      {both ? (
        <span className="relative flex items-center gap-0.5" aria-hidden>
          <Store className="h-4 w-4 text-[var(--color-sale)]" />
          <Droplet className="h-4 w-4 text-[var(--color-wash)]" />
        </span>
      ) : type === 'car_wash' ? (
        <Droplet className="relative h-5 w-5 text-[var(--color-wash)]" aria-hidden />
      ) : (
        <Store className="relative h-5 w-5 text-[var(--color-sale)]" aria-hidden />
      )}
      {vip && (
        <span
          aria-hidden
          className="absolute -end-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--color-surface)] bg-[#f59e0b] text-white"
        >
          <Star className="h-2.5 w-2.5 fill-current" />
        </span>
      )}
    </span>
  )
}

const pill =
  'inline-flex shrink-0 items-center gap-1 rounded-[var(--radius-pill)] px-2 py-0.5 text-xs font-bold leading-5'

/** Text pills: type (one or two) and VIP. VIP comes first so it reads on top. */
export function PointBadges({ type, vip }: { type: PointType; vip: boolean }) {
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {vip && (
        <span className={`${pill} bg-[var(--color-vip-soft)] text-[var(--color-vip)]`}>
          <Star className="h-3 w-3 fill-current" aria-hidden />
          VIP
        </span>
      )}
      {isSalePoint(type) && (
        <span className={`${pill} bg-[var(--color-sale-soft)] text-[var(--color-sale)]`}>
          <Store className="h-3 w-3" aria-hidden />
          نقطة بيع
        </span>
      )}
      {isCarWash(type) && (
        <span className={`${pill} bg-[var(--color-wash-soft)] text-[var(--color-wash)]`}>
          <Droplet className="h-3 w-3" aria-hidden />
          مغسلة
        </span>
      )}
    </span>
  )
}
