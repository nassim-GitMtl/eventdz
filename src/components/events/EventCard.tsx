'use client'

import Image from 'next/image'
import Link from 'next/link'
import { CalendarDays, MapPin, Heart, Globe, BadgeCheck } from 'lucide-react'
import { cn, formatDate, formatPrice } from '@/lib/utils'
import { useLocale } from '@/hooks/useLocale'
import { WILAYAS, MAJOR_CITIES } from '@/data/wilayas'
import { EventPoster, getWilayaCode } from '@/components/events/EventPoster'
import type { Event } from '@/types'

interface EventCardProps {
  event: Event
  onSave?: (id: string) => void
  isSaved?: boolean
  className?: string
  /** A finished outing: shown as past, without a price. */
  ended?: boolean
}

function LocationLine({ event, onlineLabel, light }: { event: Event; onlineLabel: string; light?: boolean }) {
  const code = event.is_online ? null : getWilayaCode(event)
  return <span className="flex min-w-0 items-center gap-1.5">
    {event.is_online ? <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : code
      ? <span className={cn('shrink-0 rounded-[5px] border px-1 text-[10px] font-semibold leading-4 tabular-nums', light ? 'border-white/40 text-white' : 'border-[var(--line-strong)] text-[var(--ink-800)]')} aria-label={`Wilaya ${code}`}>{code}</span>
      : <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
    <span className="truncate">{event.is_online ? onlineLabel : getLocationLabel(event)}</span>
  </span>
}

function getLocationLabel(event: Event) {
  const city = event.city?.name_fr ?? MAJOR_CITIES.find(city => city.id === event.city_id)?.name_fr
  const wilaya = event.wilaya?.name_fr ?? WILAYAS.find(wilaya => wilaya.id === event.wilaya_id)?.name_fr
  return city && wilaya && city !== wilaya ? `${city}, ${wilaya}` : city ?? wilaya ?? 'Lieu à préciser'
}

/** Photo-first card: the photo fills the card and the details sit on a dark scrim. */
export function EventCard({ event, onSave, isSaved, className, ended }: EventCardProps) {
  const { locale, t } = useLocale()
  const image = event.images?.find(image => image.is_cover) ?? event.images?.[0]
  const remaining = event.max_participants == null ? null : Math.max(0, event.max_participants - event.current_participants)
  const category = event.category?.[`name_${locale}`] ?? event.category?.name_fr
  return <article className={cn('group relative isolate aspect-[4/5] overflow-hidden rounded-[var(--radius-2xl)] bg-[var(--forest)] text-white sm:aspect-[3/4]', className)}>
    {image ? <Image src={image.url} alt="" fill sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw" className="-z-10 object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]" /> : <EventPoster event={event} className="-z-10" />}
    <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/30 to-black/5" />
    <div className="absolute start-3 top-3 flex max-w-[calc(100%-4rem)] flex-wrap items-center gap-1.5">
      <span className="rounded-lg bg-[var(--brand)] px-2 py-1 text-xs font-bold text-[var(--brand-ink)]">{category ?? 'Sortie'}</span>
      {event.is_featured && <span className="rounded-lg bg-[var(--forest)] px-2 py-1 text-xs font-semibold text-[var(--forest-ink)]">À la une</span>}
      {event.is_family_friendly && <span className="rounded-lg bg-black/35 px-2 py-1 text-xs font-semibold">Famille</span>}
      {event.is_women_only && <span className="rounded-lg bg-black/35 px-2 py-1 text-xs font-semibold">Femmes</span>}
    </div>
    {onSave && <button onClick={() => onSave(event.id)} aria-label={isSaved ? 'Retirer des favoris' : 'Ajouter aux favoris'} aria-pressed={!!isSaved} className="absolute end-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white text-[var(--ink-950)] shadow-sm transition-transform active:scale-95"><Heart className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} /></button>}
    <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
      <h3 className="line-clamp-2 font-display text-[1.375rem] leading-[1.05] sm:text-[1.5rem]"><Link href={`/events/${event.id}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-[var(--radius-2xl)] focus-visible:after:outline-2 focus-visible:after:outline-offset-[-3px] focus-visible:after:outline-white">{event.title}</Link></h3>
      <div className="mt-2 grid gap-1 text-[0.8125rem] text-white/85">
        <LocationLine event={event} onlineLabel={t('online')} light />
        <span className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{formatDate(event.start_date, locale, 'EEE d MMM · HH:mm')}</span>
        {event.organizer && <span className="flex min-w-0 items-center gap-1"><span className="truncate">Par {event.organizer.full_name}</span>{event.organizer.is_verified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[var(--brand)]" aria-label="Organisateur vérifié" />}</span>}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/20 pt-3 text-[0.8125rem]">
        {ended ? <span className="rounded-lg bg-white/90 px-2 py-0.5 text-xs font-semibold text-[var(--ink-950)]">{t('tripEnded')}</span> : <span className="text-base font-bold">{event.pricing_type === 'free' ? t('free') : formatPrice(event.price, 'DZD', locale)}</span>}
        {!ended && (remaining === 0 ? <span className="rounded-lg bg-white px-2 py-0.5 text-xs font-semibold text-[var(--danger)]">{t('eventFull')}</span> : remaining != null && <span className="text-white/85">{remaining} {t('seats')}</span>)}
      </div>
    </div>
  </article>
}

export function EventListCard({ event, className, ended }: EventCardProps) {
  const { locale, t } = useLocale()
  const image = event.images?.find(image => image.is_cover) ?? event.images?.[0]
  return <Link href={`/events/${event.id}`} className={cn('flex items-start gap-4 rounded-[var(--radius-2xl)] bg-white p-3 transition-colors hover:bg-[var(--bg-card)] hover:shadow-[var(--shadow-soft)]', className)}>
    <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-[var(--radius-xl)] bg-[var(--forest)]">{image ? <Image src={image.url} alt={event.title} fill sizes="96px" className="object-cover" /> : <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center font-display text-3xl tabular-nums text-white/70">{getWilayaCode(event) ?? 'DZ'}</span>}</div>
    <div className="min-w-0 flex-1 py-1"><p className={cn('mb-1 text-xs font-semibold', ended ? 'text-[var(--ink-500)]' : 'text-[var(--brand-dark)]')}>{ended ? `${t('tripEnded')} · ${formatDate(event.start_date, locale, 'EEE d MMM')}` : formatDate(event.start_date, locale, 'EEE d MMM · HH:mm')}</p><h3 className="line-clamp-2 text-[0.9375rem] font-bold leading-snug">{event.title}</h3><p className="mt-1 text-xs text-[var(--ink-700)]"><LocationLine event={event} onlineLabel={t('online')} /></p>{!ended && <p className="mt-2 text-sm font-bold">{event.pricing_type === 'free' ? t('free') : formatPrice(event.price, 'DZD', locale)}</p>}</div>
  </Link>
}
