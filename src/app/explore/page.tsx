'use client'

import { startTransition, Suspense, useDeferredValue, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { SlidersHorizontal, Grid, List, Search, X, ChevronDown, ChevronUp } from 'lucide-react'
import { EventCard, EventListCard } from '@/components/events/EventCard'
import { EventListSkeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { useEvents } from '@/hooks/useEvents'
import { useLocale } from '@/hooks/useLocale'
import { CATEGORIES } from '@/data/categories'
import { WILAYAS } from '@/data/wilayas'
import { cn } from '@/lib/utils'
import type { FilterState, Gender } from '@/types'

// ─── Types ────────────────────────────────────────────────────────────────────
type ActiveChip = { key: keyof FilterState; label: string }

function ExploreContent() {
  const { t } = useLocale()
  const searchParams = useSearchParams()

  const [filters, setFilters] = useState<Partial<FilterState>>({
    search:           searchParams?.get('q') ?? '',
    category_id:      searchParams?.get('category') ? Number(searchParams.get('category')) : null,
    wilaya_id:        searchParams?.get('wilaya')   ? Number(searchParams.get('wilaya'))   : null,
    is_free:          null,
    is_online:        null,
    is_family_friendly: null,
    verified_only:    false,
    gender:           null,
    date_from:        null,
    date_to:          null,
    sort:             'newest',
    view:             'grid',
  })

  const [showFilters, setShowFilters]           = useState(false)
  const [showAllWilayas, setShowAllWilayas]     = useState(false)
  const [showAllCategories, setShowAllCategories] = useState(false)
  const deferredSearch = useDeferredValue(filters.search ?? '')

  const { events, loading, hasMore, loadMore } = useEvents({
    ...filters,
    search: deferredSearch,
  })

  // ── Helpers ──────────────────────────────────────────────────────────────
  const updateFilter = (key: keyof FilterState, value: unknown) => {
    startTransition(() => setFilters(prev => ({ ...prev, [key]: value })))
  }

  const removeChip = (key: keyof FilterState) => {
    startTransition(() =>
      setFilters(prev => ({ ...prev, [key]: key === 'verified_only' ? false : null }))
    )
  }

  const resetFilters = () => {
    startTransition(() => setFilters({
      search: '',
      category_id: null,
      wilaya_id: null,
      is_free: null,
      is_online: null,
      is_family_friendly: null,
      verified_only: false,
      gender: null,
      date_from: null,
      date_to: null,
      sort: 'newest',
      view: filters.view ?? 'grid',
    }))
  }

  // ── Active chips (only when a filter is actually set) ─────────────────────
  const activeChips: ActiveChip[] = [
    filters.wilaya_id != null && {
      key: 'wilaya_id' as keyof FilterState,
      label: WILAYAS.find(w => w.id === filters.wilaya_id)?.name_fr ?? '',
    },
    filters.category_id != null && {
      key: 'category_id' as keyof FilterState,
      label: [
        CATEGORIES.find(c => c.id === filters.category_id)?.icon,
        CATEGORIES.find(c => c.id === filters.category_id)?.name_fr,
      ].filter(Boolean).join(' '),
    },
    filters.is_free === true  && { key: 'is_free'  as keyof FilterState, label: 'Gratuit' },
    filters.is_online === true  && { key: 'is_online' as keyof FilterState, label: '🌐 En ligne' },
    filters.is_online === false && { key: 'is_online' as keyof FilterState, label: '📍 Présentiel' },
    filters.is_family_friendly === true && { key: 'is_family_friendly' as keyof FilterState, label: '👨‍👩‍👧 Famille' },
    filters.verified_only === true && { key: 'verified_only' as keyof FilterState, label: '✓ Vérifiés' },
    filters.gender === 'male'   && { key: 'gender' as keyof FilterState, label: '♂ Hommes' },
    filters.gender === 'female' && { key: 'gender' as keyof FilterState, label: '♀ Femmes' },
    filters.date_from && { key: 'date_from' as keyof FilterState, label: `Dès ${filters.date_from}` },
    filters.date_to   && { key: 'date_to'   as keyof FilterState, label: `Jusqu'au ${filters.date_to}` },
  ].filter(Boolean) as ActiveChip[]

  const activeFilterCount = activeChips.length

  // ── Wilaya & category lists ───────────────────────────────────────────────
  const visibleWilayas    = showAllWilayas    ? WILAYAS      : WILAYAS.slice(0, 8)
  const visibleCategories = showAllCategories ? CATEGORIES   : CATEGORIES.slice(0, 8)

  // ─── Filter sidebar ────────────────────────────────────────────────────────
  const filterSidebar = (
    <aside className={cn(
      'border-b border-[rgba(140,108,76,0.12)] bg-[var(--bg-app)] px-5 py-5 lg:border-b-0 lg:border-r',
      showFilters ? 'block' : 'hidden lg:block'
    )}>
      <div className="space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-[var(--ink-950)]">Filtres</h2>
          {activeFilterCount > 0 && (
            <button onClick={resetFilters} className="text-xs font-semibold text-[var(--brand-dark)]">
              Réinitialiser
            </button>
          )}
        </div>

        {/* ── Wilaya ───────────────────────────────────────────────── */}
        <div>
          <h3 className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--ink-500)]">Wilaya</h3>
          <div className="space-y-2">
            {visibleWilayas.map(w => (
              <label key={w.id} className="flex cursor-pointer items-center gap-2.5 text-sm text-[var(--ink-700)] hover:text-[var(--ink-950)]">
                <div
                  onClick={() => updateFilter('wilaya_id', filters.wilaya_id === w.id ? null : w.id)}
                  className={cn(
                    'flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-[5px] border transition-all',
                    filters.wilaya_id === w.id
                      ? 'border-[var(--brand)] bg-[var(--brand)]'
                      : 'border-[var(--line)] bg-white'
                  )}
                >
                  {filters.wilaya_id === w.id && (
                    <svg className="h-2.5 w-2.5 text-white" fill="none" viewBox="0 0 10 8">
                      <path d="M1 4l3 3 5-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
                <span>{w.name_fr}</span>
              </label>
            ))}
          </div>
          <button
            onClick={() => setShowAllWilayas(v => !v)}
            className="mt-2 flex items-center gap-1 text-xs font-semibold text-[var(--brand-dark)]"
          >
            {showAllWilayas ? <><ChevronUp className="h-3 w-3" /> Moins</> : <><ChevronDown className="h-3 w-3" /> Voir tout ({WILAYAS.length})</>}
          </button>
        </div>

        {/* ── Catégories ───────────────────────────────────────────── */}
        <div>
          <h3 className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--ink-500)]">Catégories</h3>
          <div className="space-y-2">
            {visibleCategories.map(c => (
              <label key={c.id} className="flex cursor-pointer items-center gap-2.5 text-sm text-[var(--ink-700)] hover:text-[var(--ink-950)]">
                <div
                  onClick={() => updateFilter('category_id', filters.category_id === c.id ? null : c.id)}
                  className={cn(
                    'flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-[5px] border transition-all',
                    filters.category_id === c.id
                      ? 'border-[var(--brand)] bg-[var(--brand)]'
                      : 'border-[var(--line)] bg-white'
                  )}
                >
                  {filters.category_id === c.id && (
                    <svg className="h-2.5 w-2.5 text-white" fill="none" viewBox="0 0 10 8">
                      <path d="M1 4l3 3 5-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
                <span>{c.icon} {c.name_fr}</span>
              </label>
            ))}
          </div>
          <button
            onClick={() => setShowAllCategories(v => !v)}
            className="mt-2 flex items-center gap-1 text-xs font-semibold text-[var(--brand-dark)]"
          >
            {showAllCategories ? <><ChevronUp className="h-3 w-3" /> Moins</> : <><ChevronDown className="h-3 w-3" /> Voir tout ({CATEGORIES.length})</>}
          </button>
        </div>

        {/* ── Prix ─────────────────────────────────────────────────── */}
        <div>
          <h3 className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--ink-500)]">Prix</h3>
          <div className="space-y-2">
            {([
              { label: 'Tous',    value: null },
              { label: 'Gratuit', value: true },
              { label: 'Payant',  value: false },
            ] as { label: string; value: boolean | null }[]).map(opt => (
              <label key={String(opt.value)} className="flex cursor-pointer items-center gap-2.5 text-sm text-[var(--ink-700)] hover:text-[var(--ink-950)]">
                <div
                  onClick={() => updateFilter('is_free', opt.value)}
                  className={cn(
                    'flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full border transition-all',
                    filters.is_free === opt.value
                      ? 'border-[var(--brand)] bg-[var(--brand)]'
                      : 'border-[var(--line)] bg-white'
                  )}
                >
                  {filters.is_free === opt.value && <div className="h-2 w-2 rounded-full bg-white" />}
                </div>
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* ── Format ───────────────────────────────────────────────── */}
        <div>
          <h3 className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--ink-500)]">Format</h3>
          <div className="space-y-2">
            {([
              { label: 'Tous',        value: null },
              { label: '📍 Présentiel', value: false },
              { label: '🌐 En ligne',   value: true },
            ] as { label: string; value: boolean | null }[]).map(opt => (
              <label key={String(opt.value)} className="flex cursor-pointer items-center gap-2.5 text-sm text-[var(--ink-700)] hover:text-[var(--ink-950)]">
                <div
                  onClick={() => updateFilter('is_online', opt.value)}
                  className={cn(
                    'flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full border transition-all',
                    filters.is_online === opt.value
                      ? 'border-[var(--brand)] bg-[var(--brand)]'
                      : 'border-[var(--line)] bg-white'
                  )}
                >
                  {filters.is_online === opt.value && <div className="h-2 w-2 rounded-full bg-white" />}
                </div>
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* ── Genre ────────────────────────────────────────────────── */}
        <div>
          <h3 className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--ink-500)]">Genre</h3>
          <div className="space-y-2">
            {([
              { label: 'Tous',     value: null },
              { label: '♂ Hommes', value: 'male'   as Gender },
              { label: '♀ Femmes', value: 'female' as Gender },
            ] as { label: string; value: Gender | null }[]).map(opt => (
              <label key={String(opt.value)} className="flex cursor-pointer items-center gap-2.5 text-sm text-[var(--ink-700)] hover:text-[var(--ink-950)]">
                <div
                  onClick={() => updateFilter('gender', opt.value)}
                  className={cn(
                    'flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full border transition-all',
                    filters.gender === opt.value
                      ? 'border-[var(--brand)] bg-[var(--brand)]'
                      : 'border-[var(--line)] bg-white'
                  )}
                >
                  {filters.gender === opt.value && <div className="h-2 w-2 rounded-full bg-white" />}
                </div>
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* ── Dates ────────────────────────────────────────────────── */}
        <div>
          <h3 className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--ink-500)]">Dates</h3>
          <div className="space-y-2">
            <div>
              <label className="mb-1 block text-xs text-[var(--ink-500)]">Du</label>
              <input
                type="date"
                value={filters.date_from ?? ''}
                onChange={e => updateFilter('date_from', e.target.value || null)}
                className="w-full rounded-[12px] border border-[var(--line)] bg-white px-3 py-2 text-sm text-[var(--ink-950)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--ink-500)]">Au</label>
              <input
                type="date"
                value={filters.date_to ?? ''}
                onChange={e => updateFilter('date_to', e.target.value || null)}
                className="w-full rounded-[12px] border border-[var(--line)] bg-white px-3 py-2 text-sm text-[var(--ink-950)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30"
              />
            </div>
          </div>
        </div>

        {/* ── Autres ───────────────────────────────────────────────── */}
        <div>
          <h3 className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--ink-500)]">Autres</h3>
          <div className="space-y-2">
            {([
              { key: 'is_family_friendly', label: '👨‍👩‍👧 Adapté famille' },
              { key: 'verified_only',      label: '✓ Organisateurs vérifiés' },
            ] as { key: keyof FilterState; label: string }[]).map(opt => {
              const isChecked = !!filters[opt.key]
              return (
                <label key={opt.key} className="flex cursor-pointer items-center gap-2.5 text-sm text-[var(--ink-700)] hover:text-[var(--ink-950)]">
                  <div
                    onClick={() => updateFilter(opt.key, !isChecked)}
                    className={cn(
                      'flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-[5px] border transition-all',
                      isChecked
                        ? 'border-[var(--brand)] bg-[var(--brand)]'
                        : 'border-[var(--line)] bg-white'
                    )}
                  >
                    {isChecked && (
                      <svg className="h-2.5 w-2.5 text-white" fill="none" viewBox="0 0 10 8">
                        <path d="M1 4l3 3 5-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </div>
                  <span>{opt.label}</span>
                </label>
              )
            })}
          </div>
        </div>

      </div>
    </aside>
  )

  return (
    <div className="app-page">
      <div className="app-frame">

        {/* ── Top search bar ──────────────────────────────────────── */}
        <div className="border-b border-[rgba(140,108,76,0.12)] px-5 py-5 md:px-8">
          <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--ink-500)]">Explorer</p>
              <h1 className="mt-1 font-display text-[clamp(2rem,4vw,3rem)] leading-[0.98] text-[var(--ink-950)]">
                Trouver votre prochaine sortie
              </h1>
            </div>
          </div>

          {/* Search + wilaya + button */}
          <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_220px_auto]">
            <div className="flex items-center gap-3 rounded-[20px] border border-[rgba(140,108,76,0.12)] bg-white/90 px-4 py-3">
              <Search className="h-4 w-4 flex-shrink-0 text-[var(--ink-500)]" />
              <input
                type="text"
                value={filters.search ?? ''}
                onChange={e => updateFilter('search', e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="w-full bg-transparent text-sm text-[var(--ink-950)] placeholder:text-[var(--ink-500)] focus:outline-none"
              />
              {filters.search && (
                <button onClick={() => updateFilter('search', '')} className="flex-shrink-0">
                  <X className="h-3.5 w-3.5 text-[var(--ink-500)]" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-3 rounded-[20px] border border-[rgba(140,108,76,0.12)] bg-white/90 px-4 py-3">
              <span className="text-[var(--ink-500)]">📍</span>
              <select
                value={filters.wilaya_id ?? ''}
                onChange={e => updateFilter('wilaya_id', e.target.value ? Number(e.target.value) : null)}
                className="w-full bg-transparent text-sm text-[var(--ink-800)] focus:outline-none"
              >
                <option value="">{t('allWilayas')}</option>
                {WILAYAS.map(w => (
                  <option key={w.id} value={w.id}>{w.name_fr}</option>
                ))}
              </select>
            </div>

            <button
              className="inline-flex items-center justify-center rounded-[20px] bg-[linear-gradient(135deg,var(--brand),#ea9258)] px-6 py-3 text-sm font-semibold text-white shadow-[0_14px_30px_rgba(216,109,56,0.18)] transition-all duration-200 hover:-translate-y-0.5 active:scale-95"
            >
              Rechercher
            </button>
          </div>

          {/* Active chips + view toggle */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {/* Mobile filter button */}
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all lg:hidden',
                showFilters
                  ? 'border-[var(--brand)] bg-[rgba(216,109,56,0.08)] text-[var(--brand-dark)]'
                  : 'border-[var(--line)] bg-white/80 text-[var(--ink-800)]'
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filtres
              {activeFilterCount > 0 && (
                <span className="flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[var(--brand)] px-1 text-[10px] font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {/* Dynamic active filter chips */}
            {activeChips.map(chip => (
              <button
                key={chip.key}
                onClick={() => removeChip(chip.key)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(216,109,56,0.1)] px-3 py-1.5 text-xs font-semibold text-[var(--brand-dark)] transition-all hover:bg-[rgba(216,109,56,0.18)]"
              >
                {chip.label}
                <X className="h-3 w-3" />
              </button>
            ))}

            {activeFilterCount > 1 && (
              <button
                onClick={resetFilters}
                className="text-xs font-medium text-[var(--ink-500)] hover:text-[var(--ink-800)]"
              >
                Effacer tout
              </button>
            )}

            {/* View toggle */}
            <div className="ml-auto flex rounded-full border border-[rgba(140,108,76,0.12)] bg-white/80 p-1">
              <button
                onClick={() => updateFilter('view', 'grid')}
                className={cn('rounded-full px-3 py-1.5', filters.view === 'grid' ? 'bg-white text-[var(--brand-dark)] shadow-sm' : 'text-[var(--ink-500)]')}
              >
                <Grid className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => updateFilter('view', 'list')}
                className={cn('rounded-full px-3 py-1.5', filters.view === 'list' ? 'bg-white text-[var(--brand-dark)] shadow-sm' : 'text-[var(--ink-500)]')}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* ── Body: sidebar + results ──────────────────────────────── */}
        <div className="grid lg:grid-cols-[260px_minmax(0,1fr)]">
          {filterSidebar}

          <div className="px-5 py-5 md:px-8">
            {/* Results header */}
            <div className="mb-5 flex items-center justify-between gap-3">
              <p className="text-sm text-[var(--ink-700)]">
                {loading ? 'Chargement…' : `${events.length} événement${events.length !== 1 ? 's' : ''} trouvé${events.length !== 1 ? 's' : ''}`}
              </p>
              <div className="flex-shrink-0 rounded-[14px] border border-[rgba(140,108,76,0.12)] bg-white/80 px-3 py-2">
                <select
                  value={filters.sort ?? 'newest'}
                  onChange={e => updateFilter('sort', e.target.value)}
                  className="bg-transparent text-xs text-[var(--ink-800)] focus:outline-none"
                >
                  <option value="newest">Pertinence</option>
                  <option value="popular">{t('popular')}</option>
                  <option value="date">{t('byDate')}</option>
                  <option value="cheapest">{t('cheapest')}</option>
                </select>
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
                action={{ label: 'Réinitialiser les filtres', onClick: resetFilters }}
              />
            ) : filters.view === 'grid' ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {events.map(event => <EventCard key={event.id} event={event} />)}
              </div>
            ) : (
              <div className="space-y-3">
                {events.map(event => <EventListCard key={event.id} event={event} />)}
              </div>
            )}

            {hasMore && !loading && events.length > 0 && (
              <div className="pt-8 text-center">
                <Button variant="outline" onClick={loadMore}>Charger plus</Button>
              </div>
            )}
          </div>
        </div>

      </div>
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
