import Image from 'next/image'
import { Star } from 'lucide-react'
import AnimatedNumber from './AnimatedNumber'
import { arabicNoun, NOUNS } from '@/lib/arabic-count'

/*
 * components/public/Hero.tsx
 * Full-bleed hero with the directory's headline and live stats.
 *
 * Background: /images/hero/sales-points-hero-clean.webp — the hero photo with
 * the brand logo removed (the header already shows it), served by next/image
 * (priority, it is the LCP element). A navy scrim, darkest at the bottom,
 * keeps the white text above WCAG AA over every part of the photo; the stat
 * cards are translucent navy glass. The hero is dark in both themes.
 */

interface HeroProps {
  /** sale points, including points that are also car washes */
  salePoints: number
  /** car washes, including points that are also sale points */
  carWashes: number
  /** regions with at least one point */
  regionCount: number
  /** VIP points (shown as a small badge) */
  vipCount: number
}

export default function Hero({ salePoints, carWashes, regionCount, vipCount }: HeroProps) {
  const stats = [
    { value: salePoints, label: arabicNoun(salePoints, NOUNS.salePoint) },
    { value: carWashes, label: arabicNoun(carWashes, NOUNS.carWash) },
    { value: regionCount, label: arabicNoun(regionCount, NOUNS.region) },
  ]

  return (
    <section className="relative w-full overflow-hidden border-b border-[var(--color-border)] bg-[#0b1220]">
      {/* reserved height — no layout shift while the image loads */}
      <div className="relative min-h-[300px] w-full md:min-h-[380px]">
        <Image
          src="/images/hero/sales-points-hero-clean.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />

        {/* navy scrim: strongest behind the title and cards */}
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to top, rgba(11,18,32,.95), rgba(11,18,32,.55) 50%, rgba(11,18,32,.25))',
          }}
        />

        <div className="container relative z-10 flex min-h-[300px] flex-col justify-end pb-6 pt-14 md:min-h-[380px] md:pb-8">
          <h1 className="max-w-2xl text-3xl font-extrabold tracking-tight text-white md:text-4xl">
            نقاط البيع والمغاسل حسب المنطقة
          </h1>

          {vipCount > 0 && (
            <p className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-[var(--radius-pill)] border border-[rgba(251,191,36,0.35)] bg-[rgba(251,191,36,0.14)] px-3 py-1 text-xs font-bold text-[#fbbf24]">
              <Star className="h-3.5 w-3.5 fill-current" aria-hidden />
              <span>
                <span className="tnum">{vipCount}</span> {arabicNoun(vipCount, NOUNS.point)} VIP
              </span>
            </p>
          )}

          {/* live stats — always three across, even on phones */}
          <dl className="mt-5 grid grid-cols-3 gap-2 md:mt-6 md:max-w-xl md:gap-3">
            {stats.map((s) => (
              <div
                key={s.label}
                className="flex min-w-0 flex-col-reverse items-center rounded-[var(--radius-lg)] border border-[rgba(255,255,255,0.12)] bg-[rgba(11,18,32,0.7)] px-2 py-3.5 text-center [-webkit-backdrop-filter:blur(8px)] [backdrop-filter:blur(8px)] md:px-4"
              >
                <dt className="mt-1.5 truncate text-xs font-medium text-white/80">{s.label}</dt>
                <dd className="text-2xl font-extrabold leading-none text-white">
                  <AnimatedNumber value={s.value} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}
