import { WILAYAS } from '@/data/wilayas'
import { cn } from '@/lib/utils'
import type { Event } from '@/types'

/** Official wilaya number (16 Alger, 31 Oran…), EventDZ's small signature. */
export function getWilayaCode(event: Pick<Event, 'wilaya_id'>) {
  return WILAYAS.find(wilaya => wilaya.id === event.wilaya_id)?.code
}

/**
 * Stand-in for events without a photo: a forest panel with the wilaya number
 * set large, like a trail marker, instead of a grey box with a stock icon.
 */
export function EventPoster({ event, category, place, size = 'card', className }: {
  event: Pick<Event, 'wilaya_id' | 'is_online'>
  category?: string
  place?: string
  size?: 'card' | 'hero'
  className?: string
}) {
  const code = event.is_online ? null : getWilayaCode(event)
  const hero = size === 'hero'
  return <div aria-hidden="true" className={cn('absolute inset-0 overflow-hidden bg-[var(--forest)] text-white', className)}>
    <span className={cn(
      'absolute end-0 select-none font-display leading-[0.8] tabular-nums text-white/[0.09]',
      hero ? '-bottom-4 text-[11rem] sm:-bottom-8 sm:text-[17rem]' : '-bottom-3 text-[9rem]',
    )}>{code ?? 'DZ'}</span>
    <span className={cn('absolute inset-x-0 bottom-0 flex flex-col gap-1', hero ? 'p-6 sm:p-8' : 'p-4')}>
      {category && <span className={cn('text-white/70', hero ? 'text-sm' : 'text-xs')}>{category}</span>}
      {place && <span className={cn('font-display', hero ? 'text-2xl sm:text-3xl' : 'text-lg')}>{place}</span>}
    </span>
  </div>
}
