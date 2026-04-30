'use client'

import Image from 'next/image'
import Link from 'next/link'
import { Calendar, MapPin, Users, Heart, ArrowUpRight } from 'lucide-react'
import { cn, formatDate, formatPrice } from '@/lib/utils'
import { Badge, VerifiedBadge, WomenOnlyBadge, FamilyBadge, FreeBadge, AlmostFullBadge, FeaturedBadge } from '@/components/ui/Badge'
import { useLocale } from '@/hooks/useLocale'
import { WILAYAS, MAJOR_CITIES } from '@/data/wilayas'
import type { Event } from '@/types'

interface EventCardProps {
  event: Event
  onSave?: (id: string) => void
  isSaved?: boolean
  className?: string
}

function getLocationLabel(event: Event): string | null {
  const cityName = event.city?.name_fr
    ?? (event.city_id != null ? MAJOR_CITIES.find(c => c.id === event.city_id)?.name_fr : null)
  const wilayaName = event.wilaya?.name_fr
    ?? (event.wilaya_id != null ? WILAYAS.find(w => w.id === event.wilaya_id)?.name_fr : null)
  if (cityName && wilayaName && cityName !== wilayaName) return `${cityName}, ${wilayaName}`
  return cityName ?? wilayaName ?? null
}

export function EventCard({ event, onSave, isSaved, className }: EventCardProps) {
  const { locale, t } = useLocale()
  const coverImage = event.images?.find(i => i.is_cover) ?? event.images?.[0]
  const locationLabel = getLocationLabel(event)
  const remaining = event.max_participants != null
    ? event.max_participants - event.current_participants
    : null
  const isAlmostFull = remaining != null && remaining <= 5 && remaining > 0
  const isFull = remaining != null && remaining <= 0

  return (
    <Link href={`/events/${event.id}`} className={cn('block group', className)}>
      <div className="surface-card card-lift overflow-hidden rounded-[30px]">

        <div className="relative h-60 overflow-hidden bg-[linear-gradient(145deg,rgba(243,226,205,0.9),rgba(225,244,240,0.72))]">
          {coverImage ? (
            <Image
              src={coverImage.url}
              alt={event.title}
              fill
              sizes="(max-width: 767px) 100vw, (max-width: 1279px) 50vw, 33vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-5xl opacity-60">{event.category?.icon ?? '🎉'}</span>
            </div>
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/72 via-black/20 to-transparent" />

          <div className="absolute left-3 right-3 top-3 flex items-start justify-between">
            <div className="flex flex-wrap gap-1">
              {event.is_featured && <FeaturedBadge />}
              {event.is_women_only && <WomenOnlyBadge />}
              {event.is_family_friendly && <FamilyBadge />}
            </div>
            {onSave && (
              <button
                onClick={(e) => { e.preventDefault(); onSave(event.id) }}
                className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-full',
                  'border border-white/18 bg-black/22 backdrop-blur-sm transition-all',
                  isSaved ? 'text-red-400' : 'text-white/70 hover:text-white hover:bg-black/50'
                )}
              >
                <Heart className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} />
              </button>
            )}
          </div>

          <div className="absolute bottom-0 left-0 right-0 flex items-end justify-between p-4">
            <div className="flex flex-col gap-1">
              {event.category && (
                <span className="w-fit rounded-full border border-white/18 bg-white/14 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                  {event.category.icon} {event.category[`name_${locale}` as 'name_fr' | 'name_ar' | 'name_en'] ?? event.category.name_fr}
                </span>
              )}
              <div className="flex items-center gap-1.5 text-xs text-white/90">
                <Calendar className="h-3 w-3" />
                <span className="font-medium">{formatDate(event.start_date, locale, 'EEE d MMM • HH:mm')}</span>
              </div>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/18 bg-white/14 opacity-0 transition-opacity group-hover:opacity-100">
              <ArrowUpRight className="h-4 w-4 text-white" />
            </div>
          </div>
        </div>

        <div className="p-5">
          <h3 className="line-clamp-2 text-[1.02rem] font-semibold leading-6 text-[var(--ink-950)] transition-colors group-hover:text-[var(--brand-dark)]">
            {event.title}
          </h3>

          {(locationLabel || event.is_online) && (
            <div className="mt-3 flex items-center gap-1.5 text-xs text-[var(--ink-700)]">
              {event.is_online ? (
                <>
                  <span className="text-[#2e6385]">🌐</span>
                  <span>{t('online')}</span>
                </>
              ) : (
                <>
                  <MapPin className="h-3.5 w-3.5 flex-shrink-0 text-[var(--brand)]" />
                  <span className="truncate">{locationLabel}</span>
                </>
              )}
            </div>
          )}

          <div className="mt-4 flex items-center gap-1.5">
            <span className="text-[11px] uppercase tracking-[0.16em] text-[var(--ink-500)]">{t('organizer')}</span>
            <span className="truncate text-[12px] font-semibold text-[var(--ink-800)]">
              {event.organizer?.full_name}
            </span>
            {event.organizer?.is_verified && <VerifiedBadge />}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[rgba(117,88,59,0.12)] pt-4">
            <div>
              {event.pricing_type === 'free' ? (
                <FreeBadge />
              ) : (
                <span className="text-base font-semibold text-[var(--brand-dark)]">
                  {formatPrice(event.price, 'DZD', locale)}
                </span>
              )}
            </div>
            <div>
              {isFull ? (
                <Badge variant="danger">{t('eventFull')}</Badge>
              ) : isAlmostFull ? (
                <AlmostFullBadge />
              ) : remaining != null ? (
                <span className="flex items-center gap-1 rounded-full border border-[rgba(117,88,59,0.1)] bg-[rgba(255,255,255,0.76)] px-2.5 py-1 text-xs text-[var(--ink-500)]">
                  <Users className="h-3 w-3" />
                  {remaining} {t('seats')}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </Link>
  )
}

export function EventListCard({ event, className }: EventCardProps) {
  const { locale, t } = useLocale()
  const coverImage = event.images?.find(i => i.is_cover) ?? event.images?.[0]
  const locationLabel = getLocationLabel(event)

  return (
    <Link href={`/events/${event.id}`}>
      <div className={cn(
        'surface-card card-lift flex gap-3 rounded-[28px] p-3.5 group',
        className
      )}>
        <div className="relative h-24 w-24 flex-shrink-0 overflow-hidden rounded-[22px] bg-[linear-gradient(145deg,rgba(243,226,205,0.9),rgba(225,244,240,0.72))]">
          {coverImage ? (
            <Image
              src={coverImage.url}
              alt={event.title}
              fill
              sizes="96px"
              className="object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-2xl">
              {event.category?.icon ?? '🎉'}
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="mb-2 line-clamp-2 text-sm font-semibold text-[var(--ink-950)] transition-colors group-hover:text-[var(--brand-dark)]">{event.title}</h3>
          <div className="mb-1.5 flex items-center gap-1.5 text-xs text-[var(--ink-700)]">
            <Calendar className="h-3 w-3 text-[var(--brand)]" />
            {formatDate(event.start_date, locale, 'EEE d MMM')}
          </div>
          <div className="mb-3 flex items-center gap-1.5 text-xs text-[var(--ink-700)]">
            <MapPin className="h-3 w-3 text-[var(--brand)]" />
            {event.is_online ? t('online') : (locationLabel ?? t('online'))}
          </div>
          <div className="flex items-center justify-between">
            {event.pricing_type === 'free' ? (
              <FreeBadge />
            ) : (
              <span className="text-sm font-semibold text-[var(--brand-dark)]">
                {formatPrice(event.price, 'DZD', locale)}
              </span>
            )}
            {event.organizer?.is_verified && <VerifiedBadge />}
          </div>
        </div>
      </div>
    </Link>
  )
}
