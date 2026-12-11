'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, CalendarDays } from 'lucide-react'
import { LandingHero } from '@/components/layout/LandingHero'
import { EventCard, EventListCard } from './EventCard'
import { EventListSkeleton } from '@/components/ui/Skeleton'
import { Button } from '@/components/ui/Button'
import { useEvents } from '@/hooks/useEvents'
import { useLocale } from '@/hooks/useLocale'
import { CATEGORIES } from '@/data/categories'
import { cn } from '@/lib/utils'
import type { FilterState } from '@/types'

const browseCategories = CATEGORIES.filter(category => ['hiking', 'travel', 'beach', 'family'].includes(category.slug))

export function HomeDiscovery() {
  const { t, locale } = useLocale()
  const [search, setSearch] = useState('')
  const [wilaya, setWilaya] = useState('')
  const [filters, setFilters] = useState<Partial<FilterState>>({ sort: 'date' })
  const { events, loading, error, hasMore, loadMore, refresh } = useEvents(filters, 9)
  const filtered = !!(filters.search || filters.wilaya_id || filters.category_id)

  const reset = () => {
    setSearch('')
    setWilaya('')
    setFilters({ sort: 'date' })
  }

  return (
    <>
      <LandingHero search={search} wilaya={wilaya} onSearchChange={setSearch} onWilayaChange={setWilaya}
        onSearch={() => setFilters(previous => ({ ...previous, search: search.trim(), wilaya_id: wilaya ? Number(wilaya) : null }))} />
      <section id="trips" aria-labelledby="home-trips-title" className="scroll-mt-24 px-4 py-6 sm:px-6 md:px-10">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="home-trips-title" className="font-display text-xl leading-tight text-[var(--ink-950)] sm:text-2xl">{t('upcomingTrips')}</h2>
          <Link href="/explore" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[var(--brand-dark)]">
            {t('seeAll')} <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </div>
        <div className="mb-5 flex gap-2 overflow-x-auto pb-1" aria-label={t('popularCategories')}>
          {[{ id: null, label: t('allTrips') }, ...browseCategories.map(category => ({ id: category.id, label: category[`name_${locale}`] }))].map(category => (
            <button key={category.id ?? 'all'} type="button" aria-pressed={(filters.category_id ?? null) === category.id}
              onClick={() => setFilters(previous => ({ ...previous, category_id: category.id }))}
              className={cn('shrink-0 rounded-full border px-4 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-dark)]',
                (filters.category_id ?? null) === category.id ? 'border-[var(--ink-950)] bg-[var(--ink-950)] text-white' : 'border-[var(--line)] bg-white text-[var(--ink-700)] hover:border-[var(--brand)]')}>
              {category.label}
            </button>
          ))}
        </div>
        {error && <div role="alert" className="mb-4 rounded-xl border border-[var(--line)] p-4 text-sm">
          <p>{t('somethingWentWrong')}</p>
          <Button className="mt-3" variant="outline" size="sm" onClick={refresh}>{t('retryLoading')}</Button>
        </div>}
        {loading && events.length === 0 ? <EventListSkeleton count={3} /> : events.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {events.map(event => <div key={event.id}>
              <div className="sm:hidden"><EventListCard event={event} /></div>
              <div className="hidden sm:block"><EventCard event={event} /></div>
            </div>)}
          </div>
        ) : !error && <div className="rounded-2xl border border-dashed border-[var(--line-strong)] bg-white/60 p-6" role="status">
          <CalendarDays className="mb-3 h-6 w-6 text-[var(--brand-dark)]" aria-hidden="true" />
          <h3 className="font-semibold text-[var(--ink-950)]">{t(filtered ? 'noMatchingTrips' : 'noUpcomingTrips')}</h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-700)]">{t(filtered ? 'changeTripFilters' : 'upcomingTripsEmpty')}</p>
          {filtered && <Button className="mt-4" size="sm" variant="outline" onClick={reset}>{t('resetTripFilters')}</Button>}
        </div>}
        {hasMore && <div className="mt-6 flex justify-center"><Button variant="outline" loading={loading} onClick={loadMore}>{t('moreTrips')}</Button></div>}
      </section>
    </>
  )
}
