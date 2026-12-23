import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { addDays, format, formatDistanceToNow, isSameDay, parseISO } from 'date-fns'
import { algiersWallClock } from './algiers-time'
import { fr, ar } from 'date-fns/locale'
import type { Locale } from './i18n'
import type { Event, ParticipantStatus, EventStatus } from '@/types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatPrice(amount: number, currency = 'DZD', locale: Locale = 'fr'): string {
  if (amount === 0) {
    return locale === 'ar' ? 'مجاني' : locale === 'en' ? 'Free' : 'Gratuit'
  }
  const unit = currency === 'DZD' ? (locale === 'ar' ? 'دج' : 'DZD') : currency
  return `${amount.toLocaleString('fr-DZ')} ${unit}`
}

/** Dates read as the Algiers wall clock, the same on the server and on every device. */
export function formatDate(dateStr: string, locale: Locale = 'fr', formatStr = 'PPP'): string {
  const date = algiersWallClock(parseISO(dateStr))
  const dateLocale = locale === 'ar' ? ar : fr
  return format(date, formatStr, { locale: dateLocale })
}

export function formatDateShort(dateStr: string, locale: Locale = 'fr'): string {
  const date = algiersWallClock(parseISO(dateStr))
  const today = algiersWallClock(new Date())
  if (isSameDay(date, today)) return locale === 'ar' ? 'اليوم' : locale === 'en' ? 'Today' : "Aujourd'hui"
  if (isSameDay(date, addDays(today, 1))) return locale === 'ar' ? 'غدًا' : locale === 'en' ? 'Tomorrow' : 'Demain'
  return formatDate(dateStr, locale, 'EEE d MMM')
}

export function formatRelativeTime(dateStr: string, locale: Locale = 'fr'): string {
  const date = parseISO(dateStr)
  const dateLocale = locale === 'ar' ? ar : fr
  return formatDistanceToNow(date, { addSuffix: true, locale: dateLocale })
}

export function getSeatsColor(current: number, max: number | null): string {
  if (!max) return 'text-green-600'
  const pct = current / max
  if (pct >= 1) return 'text-red-600'
  if (pct >= 0.8) return 'text-orange-500'
  return 'text-green-600'
}

export function getSeatsLabel(current: number, max: number | null, locale: Locale = 'fr'): string {
  if (!max) return locale === 'ar' ? 'غير محدود' : locale === 'en' ? 'Unlimited' : 'Illimité'
  const remaining = max - current
  if (remaining <= 0) return locale === 'ar' ? 'مكتمل' : locale === 'en' ? 'Full' : 'Complet'
  if (locale === 'ar') return `${remaining} أماكن متبقية`
  if (locale === 'en') return `${remaining} seats left`
  return `${remaining} places restantes`
}

export function getEventStatusColor(status: EventStatus): string {
  const map: Record<EventStatus, string> = {
    draft: 'bg-gray-100 text-gray-600',
    pending_approval: 'bg-yellow-100 text-yellow-700',
    published: 'bg-green-100 text-green-700',
    full: 'bg-orange-100 text-orange-700',
    closed: 'bg-gray-100 text-gray-600',
    cancelled: 'bg-red-100 text-red-700',
    completed: 'bg-blue-100 text-blue-700',
    archived: 'bg-gray-100 text-gray-500',
  }
  return map[status] ?? 'bg-gray-100 text-gray-600'
}

export function getParticipantStatusColor(status: ParticipantStatus): string {
  const map: Record<ParticipantStatus, string> = {
    pending: 'bg-yellow-100 text-yellow-700',
    approved: 'bg-green-100 text-green-700',
    rejected: 'bg-red-100 text-red-700',
    waitlisted: 'bg-purple-100 text-purple-700',
    payment_pending: 'bg-orange-100 text-orange-700',
    paid: 'bg-blue-100 text-blue-700',
    confirmed: 'bg-green-100 text-green-700',
    checked_in: 'bg-teal-100 text-teal-700',
    cancelled: 'bg-gray-100 text-gray-600',
    refunded: 'bg-gray-100 text-gray-600',
    no_show: 'bg-red-100 text-red-700',
  }
  return map[status] ?? 'bg-gray-100 text-gray-600'
}

export function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    + '-' + Math.random().toString(36).substring(2, 7)
}

export function validateAlgerianPhone(phone: string): boolean {
  const cleaned = phone.replace(/\s/g, '')
  return /^(\+213|0)(5|6|7)\d{8}$/.test(cleaned)
}

export function formatAlgerianPhone(phone: string): string {
  const cleaned = phone.replace(/\s/g, '').replace(/^\+213/, '0')
  if (cleaned.length === 10) {
    return `${cleaned.slice(0, 4)} ${cleaned.slice(4, 7)} ${cleaned.slice(7)}`
  }
  return phone
}

export function getWhatsAppShareUrl(event: Partial<Event>, baseUrl: string): string {
  const text = encodeURIComponent(
    `🎉 ${event.title}\n📅 ${event.start_date ? formatDate(event.start_date) : ''}\n📍 ${event.address ?? ''}\n\n👉 ${baseUrl}/events/${event.id}`
  )
  return `https://wa.me/?text=${text}`
}

export function getFacebookShareUrl(url: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`
}

export function getInstagramCaption(event: Partial<Event>): string {
  return `🎉 ${event.title}
📅 ${event.start_date ? formatDate(event.start_date) : ''}
📍 ${event.address ?? ''}
💰 ${event.price === 0 ? 'Gratuit' : `${event.price} DZD`}

Rejoins-nous ! 🇩🇿 #EventDZ #Algérie #${event.title?.replace(/\s/g, '') ?? 'Event'}`
}

export function truncate(str: string, length: number): string {
  if (str.length <= length) return str
  return str.slice(0, length) + '...'
}

export function getAvatarInitials(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() ?? '')
    .join('')
}

export function downloadCSV(data: Record<string, unknown>[], filename: string): void {
  if (data.length === 0) return
  const headers = Object.keys(data[0])
  const csv = [
    headers.join(','),
    ...data.map(row =>
      headers.map(h => JSON.stringify(row[h] ?? '')).join(',')
    ),
  ].join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
