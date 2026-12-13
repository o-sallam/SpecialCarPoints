import Image from 'next/image'

/*
 * The Special Car logo, one file per theme: black lettering on the light
 * theme, white lettering on the dark one. Both sources are 3000×1431, so
 * next/image serves resized copies picked by `sizes`. A lazy image hidden
 * by `display: none` is not downloaded, so only the visible theme's logo loads.
 */
const LOGO_LIGHT = '/Special-Car-logo-black.png'
const LOGO_DARK = '/Special-Car-logo-white.png'
const WIDTH = 3000
const HEIGHT = 1431

interface Props {
  /** Height classes, e.g. "h-8 sm:h-9"; the width follows the aspect ratio. */
  className: string
  /** Rendered width per breakpoint, used to pick the file size. */
  sizes: string
}

/*
 * Keep these lazy, even in the header: an eager image is fetched while hidden,
 * so both themes' files would load. A lazy one in view still loads at once.
 */
export default function BrandLogo({ className, sizes }: Props) {
  const common = { alt: 'Special Car', width: WIDTH, height: HEIGHT, sizes, quality: 90 }
  return (
    <>
      <Image {...common} src={LOGO_LIGHT} className={`w-auto ${className} dark:hidden`} />
      <Image {...common} src={LOGO_DARK} className={`hidden w-auto ${className} dark:block`} />
    </>
  )
}
