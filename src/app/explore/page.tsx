'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { SlidersHorizontal, Grid, List, Search, X } from 'lucide-react'
import { EventCard, EventListCard } from '@/components/events/EventCard'
import { EventListSkeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { useEvents } from '@/hooks/useEvents'
import { useLocale } from '@/hooks/useLocale'
import { CATEGORIES } from '@/data/categories'
import { WILAYAS } from '@/data/wilayas'
import type { FilterState } from '@/types'

function ExploreContent() {
  const { t, locale } = useLocale()
  const router = useRouter()
  const searchParams = useSearchParams()

  const [filters, setFilters] = useState<Partial<FilterState>>({
    search: searchParams.get('q') ?? '',
    category_id: searchParams.get('category') ? Number(searchParams.get('category')) : null,
    wilaya_id: searchParams.get('wilaya') ? Number(searchParams.get('wilaya')) : null,
    sort: 'newest',
    view: 'grid',
  })
  const [showFilters, setShowFilters] = useState(false)

  const { events, loading, hasMore, loadMore } = useEvents(filters)

  const updateFilter = (key: keyof FilterState, value: unknown) => {
    setFilters(prev => ({ ...prev, [key]: value }))
  }

  const clearFilter = (key: keyof FilterState) => {
    setFilters(prev => ({ ...prev, [key]: null }))
  }

  const activeFilterCount = [
    filters.category_id,
    filters.wilaya_id,
    filters.is_free,
    filters.is_family_friendly,
    filters.is_online,
    filters.verified_only,
  ].filter(Boolean).length

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="flex-1 flex items-center gap-2 bg-white rounded-xl border border-gray-200 px-3 py-2.5 focus-within:border-orange-400 focus-within:ring-2 focus-within:ring-orange-100 transition-all">
          <Search className="w-4 h-4 text-gray-400 flex-shrink-0" />
          <input
            type="text"
            value={filters.search ?? ''}
            onChange={e => updateFilter('search', e.target.value)}
            placeholder={t('searchEvents')}
            className="flex-1 text-sm focus:outline-none text-gray-900 placeholder:text-gray-400 bg-transparent"
          />
          {filters.search && (
            <button onClick={() => updateFilter('search', '')} className="text-gray-400 hover:text-gray-600">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`relative flex items-center gap-2 px-3 py-2.5 rounded-xl border transition-colors ${
            showFilters || activeFilterCount > 0
              ? 'border-orange-400 bg-orange-50 text-orange-600'
              : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span className="text-sm font-medium hidden sm:block">Filtres</span>
          {activeFilterCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-orange-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Filter panel */}
      {showFilters && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 mb-6 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Wilaya</label>
              <select
                value={filters.wilaya_id ?? ''}
                onChange={e => updateFilter('wilaya_id', e.target.value ? Number(e.target.value) : null)}
                className="w-full text-sm border border-gray-200 rounded-lg px-2.5 py-2 focus:outline-none focus:border-orange-400 bg-white"
              >
                <option value="">{t('allWilayas')}</option>
                {WILAYAS.map(w => (
                  <option key={w.id} value={w.id}>{w.name_fr}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Catégorie</label>
              <select
                value={filters.category_id ?? ''}
                onChange={e => updateFilter('category_id', e.target.value ? Number(e.target.value) : null)}
                className="w-full text-sm border border-gray-200 rounded-lg px-2.5 py-2 focus:outline-none focus:border-orange-400 bg-white"
              >
                <option value="">{t('allCategories')}</option>
                {CATEGORIES.map(c => (
                  <option key={c.id} value={c.id}>{c.icon} {c.name_fr}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Trier par</label>
              <select
                value={filters.sort ?? 'newest'}
                onChange={e => updateFilter('sort', e.target.value)}
                className="w-full text-sm border border-gray-200 rounded-lg px-2.5 py-2 focus:outline-none focus:border-orange-400 bg-white"
              >
                <option value="newest">{t('newest')}</option>
                <option value="popular">{t('popular')}</option>
                <option value="date">{t('byDate')}</option>
                <option value="cheapest">{t('cheapest')}</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Prix</label>
              <select
                value={filters.is_free === true ? 'free' : filters.is_free === false ? 'paid' : ''}
                onChange={e => updateFilter('is_free', e.target.value === 'free' ? true : e.target.value === 'paid' ? false : null)}
                className="w-full text-sm border border-gray-200 rounded-lg px-2.5 py-2 focus:outline-none focus:border-orange-400 bg-white"
              >
                <option value="">Tous</option>
                <option value="free">Gratuit</option>
                <option value="paid">Payant</option>
              </select>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={!!filters.is_family_friendly}
                onChange={e => updateFilter('is_family_friendly', e.target.checked ? true : null)}
                className="rounded text-orange-500"
              />
              <span className="text-sm">👨‍👩‍👧 Famille</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={!!filters.verified_only}
                onChange={e => updateFilter('verified_only', e.target.checked)}
                className="rounded text-orange-500"
              />
              <span className="text-sm">✅ Organisateurs vérifiés</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.is_online === true}
                onChange={e => updateFilter('is_online', e.target.checked ? true : null)}
                className="rounded text-orange-500"
              />
              <span className="text-sm">🌐 En ligne</span>
            </label>
          </div>
        </div>
      )}

      {/* Active filters chips */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {filters.category_id && (
            <Badge variant="warning" size="md">
              {CATEGORIES.find(c => c.id === filters.category_id)?.name_fr}
              <button onClick={() => clearFilter('category_id')}><X className="w-3 h-3" /></button>
            </Badge>
          )}
          {filters.wilaya_id && (
            <Badge variant="info" size="md">
              {WILAYAS.find(w => w.id === filters.wilaya_id)?.name_fr}
              <button onClick={() => clearFilter('wilaya_id')}><X className="w-3 h-3" /></button>
            </Badge>
          )}
          {filters.is_free && (
            <Badge variant="success" size="md">Gratuit <button onClick={() => clearFilter('is_free')}><X className="w-3 h-3" /></button></Badge>
          )}
        </div>
      )}

      {/* View toggle & results count */}
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-gray-500">
          {loading ? 'Chargement...' : `${events.length} événements`}
        </p>
        <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
          <button
            onClick={() => updateFilter('view', 'grid')}
            className={`p-1.5 rounded-md transition-colors ${filters.view === 'grid' ? 'bg-white shadow-sm text-orange-500' : 'text-gray-400'}`}
          >
            <Grid className="w-4 h-4" />
          </button>
          <button
            onClick={() => updateFilter('view', 'list')}
            className={`p-1.5 rounded-md transition-colors ${filters.view === 'list' ? 'bg-white shadow-sm text-orange-500' : 'text-gray-400'}`}
          >
            <List className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Events */}
      {loading ? (
        <EventListSkeleton count={9} />
      ) : events.length === 0 ? (
        <EmptyState
          icon="🔍"
          title={t('noEvents')}
          description="Essayez d'élargir votre recherche ou de changer les filtres."
          action={{ label: 'Réinitialiser', onClick: () => setFilters({ sort: 'newest', view: 'grid' }) }}
        />
      ) : filters.view === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {events.map(event => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {events.map(event => (
            <EventListCard key={event.id} event={event} />
          ))}
        </div>
      )}

      {/* Load more */}
      {hasMore && !loading && events.length > 0 && (
        <div className="text-center mt-8">
          <Button variant="outline" onClick={loadMore}>
            Charger plus
          </Button>
        </div>
      )}
    </div>
  )
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<div className="px-4 py-6"><EventListSkeleton count={9} /></div>}>
      <ExploreContent />
    </Suspense>
  )
}
