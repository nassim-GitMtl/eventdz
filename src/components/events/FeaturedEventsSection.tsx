'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { EventCard } from './EventCard'
import { useFeaturedEvents } from '@/hooks/useEvents'
import { EventListSkeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { useLocale } from '@/hooks/useLocale'

export function FeaturedEventsSection() {
  const { events, loading, error, refresh } = useFeaturedEvents(4)
  const { t } = useLocale()

  return (
    <section className="eventdz-featured-section px-4 pb-10 pt-10 sm:px-6 sm:pt-12 md:px-10">
      <div className="mb-7 flex items-end justify-between gap-4">
        <div>
          <p className="section-eyebrow mb-2">Sélection du moment</p>
          <h2 className="section-title">{t('featuredEvents')}</h2>
        </div>
        <Link
          href="/explore"
          className="flex flex-shrink-0 items-center gap-1.5 rounded-full border border-[var(--line-strong)] bg-white/70 px-4 py-2 text-[0.8125rem] font-semibold text-[var(--ink-800)] transition-colors duration-200 hover:border-[var(--brand)] hover:bg-white hover:text-[var(--brand-dark)]"
        >
          {t('seeAll')}
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} />
        </Link>
      </div>

      {loading ? (
        <EventListSkeleton count={4} />
      ) : error ? (
        <div role="alert" className="rounded-xl border border-[var(--line)] p-5 text-sm"><p>Impossible de charger les événements.</p><button onClick={refresh} className="mt-3 font-semibold text-[var(--brand-dark)] underline">Réessayer</button></div>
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
