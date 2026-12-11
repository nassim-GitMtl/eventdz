'use client'

import Image from 'next/image'
import Link from 'next/link'
import { CalendarDays, MapPin, Users, Heart, Globe, ArrowUpRight } from 'lucide-react'
import { cn, formatDate, formatPrice } from '@/lib/utils'
import { Badge, VerifiedBadge } from '@/components/ui/Badge'
import { useLocale } from '@/hooks/useLocale'
import { WILAYAS, MAJOR_CITIES } from '@/data/wilayas'
import type { Event } from '@/types'

interface EventCardProps {
  event: Event
  onSave?: (id: string) => void
  isSaved?: boolean
  className?: string
}

function getLocationLabel(event: Event) {
  const city = event.city?.name_fr ?? MAJOR_CITIES.find(city => city.id === event.city_id)?.name_fr
  const wilaya = event.wilaya?.name_fr ?? WILAYAS.find(wilaya => wilaya.id === event.wilaya_id)?.name_fr
  return city && wilaya && city !== wilaya ? `${city}, ${wilaya}` : city ?? wilaya ?? 'Lieu à préciser'
}

export function EventCard({ event, onSave, isSaved, className }: EventCardProps) {
  const { locale, t } = useLocale()
  const image = event.images?.find(image => image.is_cover) ?? event.images?.[0]
  const remaining = event.max_participants == null ? null : Math.max(0, event.max_participants - event.current_participants)
  const category = event.category?.[`name_${locale}`] ?? event.category?.name_fr
  return <article className={cn('surface-card card-lift group relative overflow-hidden rounded-[var(--radius-2xl)]', className)}>
    <Link href={`/events/${event.id}`} aria-label={event.title} className="relative block aspect-[16/10] overflow-hidden bg-[var(--bg-muted)]">
      {image ? <Image src={image.url} alt={event.title} fill sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw" className="object-cover" /> : <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-[var(--ink-500)]"><CalendarDays className="h-10 w-10" strokeWidth={1} /><span className="text-xs">{category ?? 'Sortie'}</span></div>}
      <span className="absolute start-3 top-3 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-950)]">{formatDate(event.start_date, locale, 'd MMM')}</span>
      {event.is_featured && <span className="absolute bottom-3 start-3 rounded-lg bg-[var(--ink-950)] px-2.5 py-1 text-xs text-white">À la une</span>}
    </Link>
    {onSave && <button onClick={() => onSave(event.id)} aria-label={isSaved ? 'Retirer des favoris' : 'Ajouter aux favoris'} aria-pressed={!!isSaved} className="absolute end-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white text-[var(--brand-dark)] shadow-sm"><Heart className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} /></button>}
    <div className="p-5">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-[var(--ink-700)]"><span>{category ?? 'Sortie'}</span>{event.is_family_friendly && <span className="border-s border-[var(--line)] ps-2">Famille</span>}{event.is_women_only && <span className="border-s border-[var(--line)] ps-2">Femmes</span>}</div>
      <h3 className="line-clamp-2 font-display text-xl leading-snug"><Link href={`/events/${event.id}`} className="transition-colors hover:text-[var(--brand-dark)]">{event.title}</Link></h3>
      <p className="mt-3 flex items-center gap-2 text-xs text-[var(--ink-700)]">{event.is_online ? <Globe className="h-3.5 w-3.5 shrink-0" /> : <MapPin className="h-3.5 w-3.5 shrink-0" />}<span className="truncate">{event.is_online ? t('online') : getLocationLabel(event)}</span></p>
      <p className="mt-2 flex items-center gap-2 text-xs text-[var(--ink-700)]"><CalendarDays className="h-3.5 w-3.5 shrink-0" />{formatDate(event.start_date, locale, 'EEE d MMM · HH:mm')}</p>
      {event.organizer && <div className="mt-3 flex items-center gap-1.5 text-xs text-[var(--ink-700)]"><span className="truncate">Par {event.organizer.full_name}</span>{event.organizer.is_verified && <VerifiedBadge />}</div>}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--line)] pt-4"><span className="text-sm font-semibold">{event.pricing_type === 'free' ? t('free') : formatPrice(event.price, 'DZD', locale)}</span>{remaining === 0 ? <Badge variant="danger">{t('eventFull')}</Badge> : remaining != null ? <span className="flex items-center gap-1.5 text-xs text-[var(--ink-700)]"><Users className="h-3.5 w-3.5" />{remaining} {t('seats')}</span> : <ArrowUpRight className="h-4 w-4 text-[var(--ink-500)]" />}</div>
    </div>
  </article>
}

export function EventListCard({ event, className }: EventCardProps) {
  const { locale, t } = useLocale()
  const image = event.images?.find(image => image.is_cover) ?? event.images?.[0]
  return <Link href={`/events/${event.id}`} className={cn('surface-card card-lift flex items-start gap-4 rounded-2xl p-4', className)}>
    <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-[var(--bg-muted)]">{image ? <Image src={image.url} alt={event.title} fill sizes="96px" className="object-cover" /> : <CalendarDays className="absolute start-8 top-8 h-8 w-8 text-[var(--ink-500)]" strokeWidth={1} />}</div>
    <div className="min-w-0 flex-1"><p className="mb-1 text-xs text-[var(--brand-dark)]">{formatDate(event.start_date, locale, 'EEE d MMM · HH:mm')}</p><h3 className="line-clamp-2 text-sm font-semibold leading-relaxed">{event.title}</h3><p className="mt-1 truncate text-xs text-[var(--ink-700)]">{event.is_online ? t('online') : getLocationLabel(event)}</p><p className="mt-2 text-sm font-semibold">{event.pricing_type === 'free' ? t('free') : formatPrice(event.price, 'DZD', locale)}</p></div>
  </Link>
}
