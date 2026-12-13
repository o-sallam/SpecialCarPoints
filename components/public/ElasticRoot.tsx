'use client'

import { useEffect, useRef } from 'react'
import { useElasticBottom } from '@/lib/hooks/use-elastic'

/*
 * Wraps the page content under the header (main + footer). On Android and
 * other touch screens without native rubber-banding, it gives the bottom edge
 * an elastic bounce (lib/hooks/use-elastic.ts). Holds no transform while idle,
 * so position: fixed descendants (the fullscreen map) behave normally.
 */
export default function ElasticRoot({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useElasticBottom(ref)

  // iOS only applies :active styles (press feedback) when a touch listener exists.
  useEffect(() => {
    const noop = () => {}
    document.addEventListener('touchstart', noop, { passive: true })
    return () => document.removeEventListener('touchstart', noop)
  }, [])

  return (
    <div ref={ref} data-bounce-root="" className={className}>
      {children}
    </div>
  )
}
