'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { BellPlus, CalendarDays, Plus } from 'lucide-react'
import { EventListCard } from './EventCard'
import { WilayaAlertButton } from './WilayaAlerts'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/hooks/useAuth'
import { useLocale } from '@/hooks/useLocale'
import { getRecentPastEvents } from '@/services/events'
import type { Event } from '@/types'

const linkButton = 'inline-flex w-full sm:w-auto min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-dark)]'

/**
 * Shown when no outing matches: says what to do next instead of a dead end.
 * Without filters it also lists the latest finished outings, so a quiet week
 * still shows what happens on EventDZ.
 */
export function NoOutingsYet({ title, description, wilayaId, onReset }: {
  title: string
  description: string
  /** The wilaya being browsed, if any: the alert is for that one. */
  wilayaId?: number | null
  /** Present when filters are active. */
  onReset?: () => void
}) {
  const { t } = useLocale()
  const { isOrganizer } = useAuth()
  const [recent, setRecent] = useState<Event[]>([])
  const showRecent = !onReset

  useEffect(() => {
    if (!showRecent) return
    let active = true
    getRecentPastEvents(3).then(list => { if (active) setRecent(list) }, () => {})
    return () => { active = false }
  }, [showRecent])

  return <div>
    <div role="status" className="rounded-2xl border border-[var(--line)] bg-white p-5 sm:p-8">
      <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--bg-muted)] text-[var(--brand-dark)]">
        <CalendarDays className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      </span>
      <h3 className="font-display text-2xl leading-tight text-[var(--ink-950)]">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--ink-700)]">{description}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        {wilayaId ? <WilayaAlertButton wilayaId={wilayaId} large className="w-full sm:w-auto" /> : !onReset && <Link href="/notifications/settings#wilayas"
          className={`${linkButton} bg-[var(--brand)] text-[var(--brand-ink)] hover:bg-[var(--brand-hover)]`}>
          <BellPlus className="h-4 w-4" aria-hidden="true" />{t('alertMeNewTrips')}
        </Link>}
        {onReset && <Button className="w-full sm:w-auto" variant="outline" onClick={onReset}>{t('resetTripFilters')}</Button>}
        <Link href={isOrganizer ? '/events/create' : '/organizer-access'}
          className={`${linkButton} border border-[var(--line-strong)] bg-white text-[var(--ink-950)] hover:bg-[var(--bg-muted)]`}>
          <Plus className="h-4 w-4" aria-hidden="true" />{t('proposeTrip')}
        </Link>
      </div>
    </div>
    {recent.length > 0 && <section aria-labelledby="recent-trips-title" className="mt-8">
      <h3 id="recent-trips-title" className="mb-3 text-sm font-semibold text-[var(--ink-700)]">{t('recentTrips')}</h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {recent.map(event => <EventListCard key={event.id} event={event} ended />)}
      </div>
    </section>}
  </div>
}
