import { Droplet, Store } from 'lucide-react'
import { isCarWash, isSalePoint, normalizePointType } from '@/lib/point-type'

/** Admin pill(s) for a point's type; "both" shows the two pills side by side. */
export default function PointTypeBadge({ type }: { type: unknown }) {
  const t = normalizePointType(type)
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {isSalePoint(t) && (
        <span className="status-pill status-sale">
          <Store className="h-3 w-3" aria-hidden="true" />
          نقطة بيع
        </span>
      )}
      {isCarWash(t) && (
        <span className="status-pill status-wash">
          <Droplet className="h-3 w-3" aria-hidden="true" />
          مغسلة
        </span>
      )}
    </span>
  )
}
