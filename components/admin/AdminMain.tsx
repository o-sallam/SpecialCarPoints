'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'

/**
 * Scroll container for the admin content area. On desktop only this element
 * scrolls (the shell is viewport-high), so its scrollbar is the only one.
 * Next.js resets window scroll on navigation but not nested containers, so the
 * content area is returned to the top whenever the route changes.
 */
export default function AdminMain({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  const pathname = usePathname()

  useEffect(() => {
    ref.current?.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <main
      ref={ref}
      className="admin-scroll min-w-0 flex-1 p-4 sm:p-6 lg:p-8 md:h-screen md:overflow-y-auto"
    >
      {children}
    </main>
  )
}
