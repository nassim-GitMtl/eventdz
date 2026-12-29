import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { addDays, format, formatDistanceToNow, isSameDay, parseISO } from 'date-fns'
import { algiersWallClock } from './algiers-time'
import { toCSV } from './csv'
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
  if (!max) return 'text-[var(--success)]'
  const pct = current / max
  if (pct >= 1) return 'text-[var(--danger)]'
  if (pct >= 0.8) return 'text-[var(--warning)]'
  return 'text-[var(--success)]'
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
    draft: 'bg-[var(--bg-muted)] text-[var(--ink-700)]',
    pending_approval: 'bg-[var(--warning-soft)] text-[var(--warning)]',
    published: 'bg-[var(--success-soft)] text-[var(--success)]',
    full: 'bg-[var(--brand-light)] text-[var(--brand-dark)]',
    closed: 'bg-[var(--bg-muted)] text-[var(--ink-700)]',
    cancelled: 'bg-[var(--danger-soft)] text-[var(--danger)]',
    completed: 'bg-[var(--accent-light)] text-[var(--accent)]',
    archived: 'bg-[var(--bg-muted)] text-[var(--ink-500)]',
  }
  return map[status] ?? 'bg-[var(--bg-muted)] text-[var(--ink-700)]'
}

export function getParticipantStatusColor(status: ParticipantStatus): string {
  const map: Record<ParticipantStatus, string> = {
    pending: 'bg-[var(--warning-soft)] text-[var(--warning)]',
    approved: 'bg-[var(--success-soft)] text-[var(--success)]',
    rejected: 'bg-[var(--danger-soft)] text-[var(--danger)]',
    waitlisted: 'bg-[var(--accent-light)] text-[var(--accent)]',
    payment_pending: 'bg-[var(--brand-light)] text-[var(--brand-dark)]',
    paid: 'bg-[var(--accent-light)] text-[var(--accent)]',
    confirmed: 'bg-[var(--success-soft)] text-[var(--success)]',
    checked_in: 'bg-[var(--success-soft)] text-[var(--success)]',
    cancelled: 'bg-[var(--bg-muted)] text-[var(--ink-700)]',
    refunded: 'bg-[var(--bg-muted)] text-[var(--ink-700)]',
    no_show: 'bg-[var(--danger-soft)] text-[var(--danger)]',
  }
  return map[status] ?? 'bg-[var(--bg-muted)] text-[var(--ink-700)]'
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
  // The byte-order mark lets Excel read accents (é, è) and Arabic correctly.
  const blob = new Blob(['\uFEFF' + toCSV(data)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
