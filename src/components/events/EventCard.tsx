'use client'

import Image from 'next/image'
import Link from 'next/link'
import { Calendar, MapPin, Users, Heart } from 'lucide-react'
import { cn, formatDate, formatPrice, getSeatsLabel } from '@/lib/utils'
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
  // Prefer joined data; fall back to local static lookup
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
      <div className="bg-white rounded-2xl overflow-hidden border border-gray-100 shadow-sm hover:shadow-md transition-all duration-300 group-hover:-translate-y-0.5">
        {/* Image */}
        <div className="relative h-48 bg-gradient-to-br from-orange-100 to-orange-200 overflow-hidden">
          {coverImage ? (
            <Image
              src={coverImage.url}
              alt={event.title}
              fill
              className="object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-4xl">
              {event.category?.icon ?? '🎉'}
            </div>
          )}
          {/* Badges overlay */}
          <div className="absolute top-2 left-2 flex flex-wrap gap-1">
            {event.is_featured && <FeaturedBadge />}
            {event.is_women_only && <WomenOnlyBadge />}
            {event.is_family_friendly && <FamilyBadge />}
          </div>
          {/* Save button */}
          {onSave && (
            <button
              onClick={(e) => { e.preventDefault(); onSave(event.id) }}
              className={cn(
                'absolute top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center',
                'bg-white/90 backdrop-blur-sm shadow-sm transition-colors',
                isSaved ? 'text-red-500' : 'text-gray-400 hover:text-red-400'
              )}
            >
              <Heart className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
            </button>
          )}
          {/* Category */}
          <div className="absolute bottom-2 left-2">
            <span className="text-xs font-medium px-2 py-1 rounded-full bg-black/50 text-white backdrop-blur-sm">
              {event.category?.icon} {event.category?.name_fr}
            </span>
          </div>
        </div>

        {/* Content */}
        <div className="p-4">
          <h3 className="font-semibold text-gray-900 text-sm leading-tight line-clamp-2 mb-2 group-hover:text-orange-600 transition-colors">
            {event.title}
          </h3>

          <div className="space-y-1.5 mb-3">
            <div className="flex items-center gap-1.5 text-gray-500 text-xs">
              <Calendar className="w-3.5 h-3.5 flex-shrink-0 text-orange-400" />
              <span>{formatDate(event.start_date, locale, 'EEE d MMM • HH:mm')}</span>
            </div>
            {locationLabel && (
              <div className="flex items-center gap-1.5 text-gray-500 text-xs">
                <MapPin className="w-3.5 h-3.5 flex-shrink-0 text-orange-400" />
                <span className="truncate">{locationLabel}</span>
              </div>
            )}
            {event.is_online && (
              <div className="flex items-center gap-1.5 text-gray-500 text-xs">
                <span className="w-3.5 h-3.5 flex-shrink-0 text-blue-400 text-center">🌐</span>
                <span>{t('online')}</span>
              </div>
            )}
          </div>

          {/* Organizer */}
          <div className="flex items-center gap-1.5 mb-3">
            <span className="text-xs text-gray-500">{t('organizer')}:</span>
            <span className="text-xs font-medium text-gray-700 truncate">
              {event.organizer?.full_name}
            </span>
            {event.organizer?.is_verified && <VerifiedBadge />}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between pt-3 border-t border-gray-50">
            <div>
              {event.pricing_type === 'free' ? (
                <FreeBadge />
              ) : (
                <span className="text-sm font-semibold text-orange-600">
                  {formatPrice(event.price, 'DZD', locale)}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 text-xs">
              {isFull ? (
                <Badge variant="danger">{t('eventFull')}</Badge>
              ) : isAlmostFull ? (
                <AlmostFullBadge />
              ) : remaining != null ? (
                <span className="text-gray-500 flex items-center gap-1">
                  <Users className="w-3 h-3" />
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
        'flex gap-3 bg-white rounded-xl p-3 border border-gray-100 shadow-sm hover:shadow-md transition-all duration-200',
        className
      )}>
        <div className="relative w-24 h-24 rounded-xl overflow-hidden flex-shrink-0 bg-orange-50">
          {coverImage ? (
            <Image src={coverImage.url} alt={event.title} fill className="object-cover" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-2xl">
              {event.category?.icon ?? '🎉'}
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-900 text-sm line-clamp-2 mb-1">{event.title}</h3>
          <div className="flex items-center gap-1 text-gray-500 text-xs mb-1">
            <Calendar className="w-3 h-3" />
            {formatDate(event.start_date, locale, 'EEE d MMM')}
          </div>
          <div className="flex items-center gap-1 text-gray-500 text-xs mb-2">
            <MapPin className="w-3 h-3" />
            {event.is_online ? t('online') : (locationLabel ?? t('online'))}
          </div>
          <div className="flex items-center justify-between">
            {event.pricing_type === 'free' ? (
              <FreeBadge />
            ) : (
              <span className="text-xs font-semibold text-orange-600">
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
