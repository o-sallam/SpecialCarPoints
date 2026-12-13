'use client'

import { LazyMotion, MotionConfig, domMax } from 'framer-motion'

/*
 * Motion for the public pages. domMax adds layout (FLIP) animations; `strict`
 * makes sure only the light `m.*` components are used. reducedMotion="user"
 * turns transform animations off for people who ask for less motion, leaving
 * opacity fades.
 */
export default function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  )
}
