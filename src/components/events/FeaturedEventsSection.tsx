'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { EventCard } from './EventCard'
import { useFeaturedEvents } from '@/hooks/useEvents'
import { EventListSkeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { useLocale } from '@/hooks/useLocale'

export function FeaturedEventsSection() {
  const { events, loading } = useFeaturedEvents(6)
  const { t } = useLocale()

  return (
    <section className="px-4 py-10 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-gray-900">{t('featuredEvents')}</h2>
        <Link href="/explore" className="flex items-center gap-1 text-orange-500 text-sm font-medium hover:text-orange-600">
          {t('seeAll')} <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {loading ? (
        <EventListSkeleton count={6} />
      ) : events.length === 0 ? (
        <EmptyState
          icon="🎉"
          title="Aucun événement en vedette"
          description="Revenez bientôt pour découvrir des événements à la une."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {events.map(event => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}
    </section>
  )
}
