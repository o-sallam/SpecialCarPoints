/** Placeholder while the map code and first tiles load. */
export default function MapSkeleton() {
  return (
    <div className="skeleton h-full w-full" role="status" aria-label="جاري تحميل الخريطة">
      <span className="sr-only">جاري تحميل الخريطة…</span>
    </div>
  )
}
