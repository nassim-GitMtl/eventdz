import Image from 'next/image'
import { cn } from '@/lib/utils'

/** Drawn width in px. The brand's "petit" files are for under 150 px; at this size the full ticket applies. */
export const LOGO_WIDTH = 152
const LOGO_HEIGHT = Math.round(LOGO_WIDTH * 200 / 814)

/** The Event DZ ticket, used exactly as delivered: red on light backgrounds, white on dark or photo backgrounds. */
export function Logo({ tone = 'dark', className }: { tone?: 'dark' | 'light'; className?: string }) {
  return (
    <Image
      src={tone === 'light' ? '/brand/billet-fond-sombre.svg' : '/brand/billet-couleur.svg'}
      alt="Event DZ"
      width={LOGO_WIDTH}
      height={LOGO_HEIGHT}
      unoptimized
      className={cn('block h-auto shrink-0', className)}
    />
  )
}
