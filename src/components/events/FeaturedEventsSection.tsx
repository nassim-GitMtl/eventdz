'use client'

import Link from 'next/link'
import { EventCard } from './EventCard'
import { useFeaturedEvents } from '@/hooks/useEvents'
import { EventListSkeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { useLocale } from '@/hooks/useLocale'

export function FeaturedEventsSection() {
  const { events, loading } = useFeaturedEvents(4)
  const { t } = useLocale()

  return (
    <section className="eventdz-featured-section px-4 pb-8 pt-7 sm:px-6 sm:pt-10 md:px-10">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 className="font-display text-[1.85rem] leading-none text-[var(--ink-950)] sm:text-[2rem]">{t('featuredEvents')}</h2>
        <Link href="/explore" className="text-sm font-semibold text-[var(--brand-dark)] transition-colors hover:text-[var(--brand)]">
          {t('seeAll')}
        </Link>
      </div>

      {loading ? (
        <EventListSkeleton count={4} />
      ) : events.length === 0 ? (
        <EmptyState
          icon="🎉"
          title="Aucun événement en vedette"
          description="Revenez bientôt pour découvrir des événements à la une."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {events.map(event => (
            <EventCard key={event.id} event={event} className="content-visibility-auto" />
          ))}
        </div>
      )}
    </section>
  )
}
