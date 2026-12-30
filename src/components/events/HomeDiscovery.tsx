'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { LandingHero } from '@/components/layout/LandingHero'
import { EventCard } from './EventCard'
import { NoOutingsYet } from './NoOutingsYet'
import { EventListSkeleton } from '@/components/ui/Skeleton'
import { Button } from '@/components/ui/Button'
import { useEvents, useFeaturedEvents } from '@/hooks/useEvents'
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
  const { events: featured } = useFeaturedEvents(60)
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
      {!filtered && featured.length > 0 && <section className="page-shell pt-8">
        <h2 className="mb-4 text-xl font-bold">{t('featuredEvents')}</h2>
        <div className="flex snap-x gap-4 overflow-x-auto pb-3">
          {featured.map(event => <div key={event.id} className="w-[83%] shrink-0 snap-start sm:w-[47%] lg:w-[32%]">
            <EventCard event={{ ...event, is_featured: true }} />
          </div>)}
        </div>
      </section>}
      <section id="trips"  aria-labelledby="home-trips-title" className="page-shell scroll-mt-24 py-10 sm:py-14">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 id="home-trips-title" className="section-title">{t('upcomingTrips')}</h2>
          <Link href="/explore" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[var(--ink-950)] hover:text-[var(--brand-dark)]">
            {t('seeAll')} <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </div>
        <div className="-mx-3 mb-6 flex gap-2 overflow-x-auto px-3 pb-1 no-scrollbar sm:mx-0 sm:px-0" aria-label={t('popularCategories')}>
          {[{ id: null, label: t('allTrips') }, ...browseCategories.map(category => ({ id: category.id, label: category[`name_${locale}`] }))].map(category => (
            <button key={category.id ?? 'all'} type="button" aria-pressed={(filters.category_id ?? null) === category.id}
              onClick={() => setFilters(previous => ({ ...previous, category_id: category.id }))}
              className={cn('shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-dark)]',
                (filters.category_id ?? null) === category.id ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--forest-ink)]' : 'border-[var(--line-strong)] bg-white text-[var(--ink-800)] hover:border-[var(--ink-500)]')}>
              {category.label}
            </button>
          ))}
        </div>
        {error && <div role="alert" className="mb-4 rounded-[var(--radius-xl)] border border-[var(--line)] bg-white p-4 text-sm">
          <p>{t('somethingWentWrong')}</p>
          <Button className="mt-3" variant="outline" size="sm" onClick={refresh}>{t('retryLoading')}</Button>
        </div>}
        {loading && events.length === 0 ? <EventListSkeleton count={3} /> : events.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
            {events.map(event => <EventCard key={event.id} event={event} />)}
          </div>
        ) : !error && <NoOutingsYet title={t(filtered ? 'noMatchingTrips' : 'noUpcomingTrips')}
          description={t(filtered ? 'changeTripFilters' : 'upcomingTripsEmpty')}
          wilayaId={filters.wilaya_id} onReset={filtered ? reset : undefined} />}
        {hasMore && <div className="mt-6 flex justify-center"><Button variant="outline" loading={loading} onClick={loadMore}>{t('moreTrips')}</Button></div>}
      </section>
    </>
  )
}
