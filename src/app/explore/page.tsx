'use client'

import { startTransition, Suspense, useDeferredValue, useState, useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { SlidersHorizontal, Grid, List, Search, X, ChevronDown, ChevronUp, MapPin, Bookmark, BookmarkCheck } from 'lucide-react'
import { EventCard, EventListCard } from '@/components/events/EventCard'
import { CategoryIcon } from '@/components/events/CategoryIcon'
import { EventListSkeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { useEvents } from '@/hooks/useEvents'
import { useLocale } from '@/hooks/useLocale'
import { CATEGORIES } from '@/data/categories'
import { WILAYAS } from '@/data/wilayas'
import { cn } from '@/lib/utils'
import { parseEventFilters, eventFiltersUrl } from '@/lib/event-filters'
import { savedSearchLabel, parseSavedSearches, addSavedSearch, readSavedSearchesRaw, writeSavedSearches, subscribeSavedSearches } from '@/lib/saved-searches'
import toast from 'react-hot-toast'
import type { FilterState, Gender } from '@/types'

type ActiveChip = { key: keyof FilterState; label: string }

function FilterCheckbox({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <input
      type="checkbox"
      checked={checked}
      onChange={onChange}
      className={cn(
        'flex h-4 w-4 flex-shrink-0 cursor-pointer items-center justify-center rounded-[5px] border transition-colors',
        checked ? 'border-[var(--brand)] bg-[var(--brand)]' : 'border-[var(--line-strong)] bg-white hover:border-[var(--brand)]'
      )}
    />
  )
}

function FilterRadio({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <input
      type="checkbox"
      checked={checked}
      onChange={onChange}
      className={cn(
        'flex h-4 w-4 flex-shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors',
        checked ? 'border-[var(--brand)] bg-[var(--brand)]' : 'border-[var(--line-strong)] bg-white hover:border-[var(--brand)]'
      )}
    />
  )
}

function FilterSectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-3 text-xs font-semibold text-[var(--ink-700)]">
      {children}
    </h3>
  )
}

function ExploreContent() {
  const { t } = useLocale()
  const searchParams = useSearchParams()

  const [filters, setFilters] = useState<Partial<FilterState>>(() => parseEventFilters(searchParams ?? new URLSearchParams()))

  // Follow back/forward and shared links: adopt URL changes during render
  // (React's "adjust state on prop change" pattern) instead of in an effect.
  const paramsKey = searchParams?.toString() ?? ''
  const [syncedParams, setSyncedParams] = useState(paramsKey)
  if (paramsKey !== syncedParams) {
    setSyncedParams(paramsKey)
    const incoming = parseEventFilters(new URLSearchParams(paramsKey))
    if (eventFiltersUrl(filters) !== eventFiltersUrl(incoming)) setFilters(incoming)
  }

  useEffect(() => {
    const url = eventFiltersUrl(filters)
    if (window.location.pathname + window.location.search !== url) window.history.replaceState(window.history.state, '', url)
  }, [filters])

  const shareSearch = async () => {
    try {
      await navigator.clipboard.writeText(new URL(eventFiltersUrl(filters), window.location.origin).href)
      toast.success('Lien de recherche copié')
    } catch { toast.error('Impossible de copier le lien. Vous pouvez copier l’adresse de la page.') }
  }

  // Saved searches live in localStorage; useSyncExternalStore keeps tabs in sync.
  const savedRaw = useSyncExternalStore(subscribeSavedSearches, readSavedSearchesRaw, () => '[]')
  const savedSearches = useMemo(() => parseSavedSearches(savedRaw), [savedRaw])
  const currentUrl = eventFiltersUrl({ ...filters, view: undefined })
  const isSaved = savedSearches.some(item => item.url === currentUrl)
  const toggleSavedSearch = () => {
    if (isSaved) {
      writeSavedSearches(savedSearches.filter(item => item.url !== currentUrl))
      return
    }
    const label = savedSearchLabel(filters, {
      category: CATEGORIES.find(c => c.id === filters.category_id)?.name_fr,
      wilaya: WILAYAS.find(w => w.id === filters.wilaya_id)?.name_fr,
    })
    if (writeSavedSearches(addSavedSearch(savedSearches, { url: currentUrl, label }))) toast.success('Recherche enregistrée sur cet appareil')
    else toast.error('Impossible d’enregistrer sur cet appareil.')
  }

  const [showFilters, setShowFilters]             = useState(false)
  const [showAllWilayas, setShowAllWilayas]       = useState(false)
  const [showAllCategories, setShowAllCategories] = useState(false)

  const deferredSearch = useDeferredValue(filters.search ?? '')

  const { events, loading, error, hasMore, loadMore, refresh } = useEvents({
    ...filters,
    search: deferredSearch,
  })

  const updateFilter = useCallback((key: keyof FilterState, value: unknown) => {
    startTransition(() => setFilters(prev => ({ ...prev, [key]: value })))
  }, [])

  const removeChip = useCallback((key: keyof FilterState) => {
    startTransition(() =>
      setFilters(prev => ({ ...prev, [key]: key === 'verified_only' ? false : null }))
    )
  }, [])

  const resetFilters = useCallback(() => {
    startTransition(() => setFilters(prev => ({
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
      view: prev.view ?? 'grid',
    })))
  }, [])

  const activeChips: ActiveChip[] = [
    filters.wilaya_id != null && {
      key: 'wilaya_id' as keyof FilterState,
      label: WILAYAS.find(w => w.id === filters.wilaya_id)?.name_fr ?? '',
    },
    filters.category_id != null && {
      key: 'category_id' as keyof FilterState,
      label: [
        CATEGORIES.find(c => c.id === filters.category_id)?.name_fr,
      ].filter(Boolean).join(' '),
    },
    filters.is_free === true  && { key: 'is_free'  as keyof FilterState, label: 'Gratuit' },
    filters.is_free === false && { key: 'is_free' as keyof FilterState, label: 'Payant' },
    filters.is_online === true  && { key: 'is_online' as keyof FilterState, label: 'En ligne' },
    filters.is_online === false && { key: 'is_online' as keyof FilterState, label: 'Présentiel' },
    filters.is_family_friendly === true && { key: 'is_family_friendly' as keyof FilterState, label: 'Famille' },
    filters.verified_only === true && { key: 'verified_only' as keyof FilterState, label: 'Vérifiés' },
    filters.gender === 'male'   && { key: 'gender' as keyof FilterState, label: 'Hommes' },
    filters.gender === 'female' && { key: 'gender' as keyof FilterState, label: 'Femmes' },
    filters.date_from && { key: 'date_from' as keyof FilterState, label: `Dès ${filters.date_from}` },
    filters.date_to   && { key: 'date_to'   as keyof FilterState, label: `Jusqu'au ${filters.date_to}` },
  ].filter(Boolean) as ActiveChip[]

  const activeFilterCount = activeChips.length
  const visibleWilayas    = showAllWilayas    ? WILAYAS    : WILAYAS.slice(0, 8)
  const visibleCategories = showAllCategories ? CATEGORIES : CATEGORIES.slice(0, 8)

  const filterSidebar = (
    <aside className={cn(
      'border-b border-[var(--line)] bg-[var(--bg-app)] px-5 py-6 lg:border-b-0 lg:border-r',
      showFilters ? 'block' : 'hidden lg:block'
    )}>
      <div className="space-y-6">

        <div className="flex items-center justify-between">
          <h2 className="text-[0.9375rem] font-semibold text-[var(--ink-950)]">Filtres</h2>
          {activeFilterCount > 0 && (
            <button
              onClick={resetFilters}
              className="text-[0.75rem] font-semibold text-[var(--brand-dark)] hover:text-[var(--brand)]"
            >
              Réinitialiser
            </button>
          )}
        </div>

        {/* Wilaya */}
        <div>
          <FilterSectionLabel>Wilaya</FilterSectionLabel>
          <div className="space-y-2">
            {visibleWilayas.map(w => (
              <label key={w.id} className="flex cursor-pointer items-center gap-2.5 text-[0.875rem] text-[var(--ink-700)] hover:text-[var(--ink-950)]">
                <FilterCheckbox
                  checked={filters.wilaya_id === w.id}
                  onChange={() => updateFilter('wilaya_id', filters.wilaya_id === w.id ? null : w.id)}
                />
                <span className="w-5 text-[11px] tabular-nums text-[var(--ink-500)]">{w.code}</span>
                <span>{w.name_fr}</span>
              </label>
            ))}
          </div>
          <button
            onClick={() => setShowAllWilayas(v => !v)}
            className="mt-2.5 flex items-center gap-1 text-[0.75rem] font-semibold text-[var(--brand-dark)] hover:text-[var(--brand)]"
          >
            {showAllWilayas
              ? <><ChevronUp className="h-3 w-3" /> Moins</>
              : <><ChevronDown className="h-3 w-3" /> Voir tout ({WILAYAS.length})</>
            }
          </button>
        </div>

        {/* Catégories */}
        <div>
          <FilterSectionLabel>Catégories</FilterSectionLabel>
          <div className="space-y-2">
            {visibleCategories.map(c => (
              <label key={c.id} className="flex cursor-pointer items-center gap-2.5 text-[0.875rem] text-[var(--ink-700)] hover:text-[var(--ink-950)]">
                <FilterCheckbox
                  checked={filters.category_id === c.id}
                  onChange={() => updateFilter('category_id', filters.category_id === c.id ? null : c.id)}
                />
                <CategoryIcon slug={c.slug} className="h-4 w-4" /><span>{c.name_fr}</span>
              </label>
            ))}
          </div>
          <button
            onClick={() => setShowAllCategories(v => !v)}
            className="mt-2.5 flex items-center gap-1 text-[0.75rem] font-semibold text-[var(--brand-dark)] hover:text-[var(--brand)]"
          >
            {showAllCategories
              ? <><ChevronUp className="h-3 w-3" /> Moins</>
              : <><ChevronDown className="h-3 w-3" /> Voir tout ({CATEGORIES.length})</>
            }
          </button>
        </div>

        {/* Prix */}
        <div>
          <FilterSectionLabel>Prix</FilterSectionLabel>
          <div className="space-y-2">
            {([
              { label: 'Tous',    value: null },
              { label: 'Gratuit', value: true },
              { label: 'Payant',  value: false },
            ] as { label: string; value: boolean | null }[]).map(opt => (
              <label key={String(opt.value)} className="flex cursor-pointer items-center gap-2.5 text-[0.875rem] text-[var(--ink-700)] hover:text-[var(--ink-950)]">
                <FilterRadio
                  checked={filters.is_free === opt.value}
                  onChange={() => updateFilter('is_free', opt.value)}
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Format */}
        <div>
          <FilterSectionLabel>Format</FilterSectionLabel>
          <div className="space-y-2">
            {([
              { label: 'Tous',       value: null },
              { label: 'Présentiel', value: false },
              { label: 'En ligne',   value: true },
            ] as { label: string; value: boolean | null }[]).map(opt => (
              <label key={String(opt.value)} className="flex cursor-pointer items-center gap-2.5 text-[0.875rem] text-[var(--ink-700)] hover:text-[var(--ink-950)]">
                <FilterRadio
                  checked={filters.is_online === opt.value}
                  onChange={() => updateFilter('is_online', opt.value)}
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Genre */}
        <div>
          <FilterSectionLabel>Genre</FilterSectionLabel>
          <div className="space-y-2">
            {([
              { label: 'Tous',    value: null },
              { label: 'Hommes',  value: 'male'   as Gender },
              { label: 'Femmes',  value: 'female' as Gender },
            ] as { label: string; value: Gender | null }[]).map(opt => (
              <label key={String(opt.value)} className="flex cursor-pointer items-center gap-2.5 text-[0.875rem] text-[var(--ink-700)] hover:text-[var(--ink-950)]">
                <FilterRadio
                  checked={filters.gender === opt.value}
                  onChange={() => updateFilter('gender', opt.value)}
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Dates */}
        <div>
          <FilterSectionLabel>Dates (heure d’Alger)</FilterSectionLabel>
          <div className="space-y-2">
            <div>
              <label className="mb-1.5 block text-[0.75rem] font-medium text-[var(--ink-700)]">Du</label>
              <input
                type="date"
                value={filters.date_from ?? ''}
                onChange={e => updateFilter('date_from', e.target.value || null)}
                className="w-full rounded-[var(--radius-md)] border border-[var(--line-strong)] bg-white px-3 py-2 text-[0.875rem] text-[var(--ink-950)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/25"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[0.75rem] font-medium text-[var(--ink-700)]">Au</label>
              <input
                type="date"
                value={filters.date_to ?? ''}
                onChange={e => updateFilter('date_to', e.target.value || null)}
                className="w-full rounded-[var(--radius-md)] border border-[var(--line-strong)] bg-white px-3 py-2 text-[0.875rem] text-[var(--ink-950)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/25"
              />
            </div>
          </div>
        </div>

        {/* Autres */}
        <div>
          <FilterSectionLabel>Autres</FilterSectionLabel>
          <div className="space-y-2">
            {([
              { key: 'is_family_friendly', label: 'Adapté famille' },
              { key: 'verified_only',      label: 'Organisateurs vérifiés' },
            ] as { key: keyof FilterState; label: string }[]).map(opt => {
              const isChecked = !!filters[opt.key]
              return (
                <label key={opt.key} className="flex cursor-pointer items-center gap-2.5 text-[0.875rem] text-[var(--ink-700)] hover:text-[var(--ink-950)]">
                  <FilterCheckbox
                    checked={isChecked}
                    onChange={() => updateFilter(opt.key, !isChecked)}
                  />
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

        {/* Top search bar */}
        <div className="border-b border-[var(--line)] px-5 py-6 md:px-8">
          <div className="mb-5">
            <h1 className="section-title-lg">
              Trouver votre prochaine sortie
            </h1>
          </div>

          {/* Search + wilaya + button */}
          <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_210px_auto]">
            <div className="flex items-center gap-3 rounded-[var(--radius-xl)] border border-[var(--line-strong)] bg-white/90 px-4 py-3 focus-within:border-[var(--brand)] focus-within:ring-2 focus-within:ring-[var(--brand-glow)] transition-colors">
              <Search className="h-4 w-4 flex-shrink-0 text-[var(--ink-500)]" strokeWidth={2} />
              <input
                type="text"
                aria-label="Rechercher une sortie"
                value={filters.search ?? ''}
                onChange={e => updateFilter('search', e.target.value)}
                onKeyDown={e => e.key === 'Enter' && updateFilter('search', filters.search)}
                placeholder={t('searchPlaceholder')}
                className="w-full bg-transparent text-[0.875rem] text-[var(--ink-950)] placeholder:text-[var(--ink-500)] focus:outline-none"
              />
              {filters.search && (
                <button aria-label="Effacer la recherche" onClick={() => updateFilter('search', '')} className="flex-shrink-0 transition-colors hover:text-[var(--ink-950)]">
                  <X className="h-3.5 w-3.5 text-[var(--ink-500)]" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5 rounded-[var(--radius-xl)] border border-[var(--line-strong)] bg-white/90 px-4 py-3">
              <MapPin className="h-4 w-4 flex-shrink-0 text-[var(--ink-500)]" strokeWidth={1.75} />
              <select
                aria-label="Wilaya"
                value={filters.wilaya_id ?? ''}
                onChange={e => updateFilter('wilaya_id', e.target.value ? Number(e.target.value) : null)}
                className="w-full bg-transparent text-[0.875rem] text-[var(--ink-800)] focus:outline-none"
              >
                <option value="">{t('allWilayas')}</option>
                {WILAYAS.map(w => (
                  <option key={w.id} value={w.id}>{w.code} · {w.name_fr}</option>
                ))}
              </select>
            </div>

            <button
              onClick={() => updateFilter('search', filters.search)}
              className="inline-flex items-center justify-center gap-2 rounded-[var(--radius-xl)] bg-[var(--brand-dark)] bg-[image:var(--brand-gradient)] px-6 py-3 text-[0.875rem] font-semibold text-white shadow-[var(--shadow-brand)] transition-colors duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-brand-lg)] active:scale-[0.98]"
            >
              Rechercher
            </button>
          </div>

          {/* Active chips + view toggle */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {/* Mobile filter toggle */}
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.75rem] font-semibold transition-colors lg:hidden',
                showFilters
                  ? 'border-[var(--brand)] bg-[rgba(216,109,56,0.08)] text-[var(--brand-dark)]'
                  : 'border-[var(--line-strong)] bg-white/80 text-[var(--ink-800)]'
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={2} />
              Filtres
              {activeFilterCount > 0 && (
                <span className="flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[var(--brand)] px-1 text-[0.625rem] font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {/* Active filter chips */}
            {activeChips.map(chip => (
              <button
                key={chip.key}
                onClick={() => removeChip(chip.key)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(216,109,56,0.1)] px-3 py-1.5 text-[0.75rem] font-semibold text-[var(--brand-dark)] transition-colors hover:bg-[rgba(216,109,56,0.18)]"
              >
                {chip.label}
                <X className="h-3 w-3" />
              </button>
            ))}

            {activeFilterCount > 1 && (
              <button
                onClick={resetFilters}
                className="text-[0.75rem] font-medium text-[var(--ink-500)] hover:text-[var(--ink-800)]"
              >
                Effacer tout
              </button>
            )}

            {/* Save, share and view toggle stay together on one row */}
            <div className="ms-auto flex items-center gap-2">
            {currentUrl !== '/explore' && (
              <button type="button" onClick={toggleSavedSearch} aria-pressed={isSaved}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-strong)] px-3 py-2 text-xs font-semibold text-[var(--ink-800)] transition-colors hover:bg-[var(--bg-muted)]">
                {isSaved ? <BookmarkCheck className="h-3.5 w-3.5 text-[var(--brand)]" aria-hidden="true" /> : <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />}
                {isSaved ? 'Enregistrée' : 'Enregistrer'}
              </button>
            )}
            <button onClick={shareSearch} className="rounded-full border border-[var(--line-strong)] px-3 py-2 text-xs font-semibold text-[var(--brand-dark)] transition-colors hover:bg-[var(--bg-muted)]"><span className="sm:hidden">Partager</span><span className="hidden sm:inline">Partager la recherche</span></button>
            <div className="flex rounded-full border border-[var(--line-strong)] bg-white/80 p-1">
              <button
                onClick={() => updateFilter('view', 'grid')}
                aria-label="Vue grille"
                className={cn(
                  'rounded-full px-3 py-1.5 transition-colors',
                  filters.view === 'grid'
                    ? 'bg-white text-[var(--brand-dark)] shadow-sm'
                    : 'text-[var(--ink-500)] hover:text-[var(--ink-800)]'
                )}
              >
                <Grid className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => updateFilter('view', 'list')}
                aria-label="Vue liste"
                className={cn(
                  'rounded-full px-3 py-1.5 transition-colors',
                  filters.view === 'list'
                    ? 'bg-white text-[var(--brand-dark)] shadow-sm'
                    : 'text-[var(--ink-500)] hover:text-[var(--ink-800)]'
                )}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
            </div>
          </div>
        </div>

        {savedSearches.length > 0 && (
          <nav aria-label="Recherches enregistrées" className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] px-5 py-3 md:px-8">
            <span className="text-xs text-[var(--ink-500)]">Recherches enregistrées</span>
            {savedSearches.map(item => (
              <span key={item.url} className="inline-flex items-center rounded-full border border-[var(--line)] bg-white text-xs">
                <Link href={item.url} aria-current={item.url === currentUrl ? 'true' : undefined}
                  className={cn('rounded-s-full py-1.5 ps-3 pe-2 transition-colors hover:bg-[var(--bg-muted)]', item.url === currentUrl ? 'font-semibold text-[var(--brand-dark)]' : 'text-[var(--ink-800)]')}>
                  {item.label}
                </Link>
                <button type="button" aria-label={`Supprimer la recherche ${item.label}`}
                  onClick={() => writeSavedSearches(savedSearches.filter(saved => saved.url !== item.url))}
                  className="rounded-e-full py-1.5 pe-2 ps-1 text-[var(--ink-500)] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--ink-950)]">
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            ))}
          </nav>
        )}

        {/* Body: sidebar + results */}
        <div className="grid lg:grid-cols-[260px_minmax(0,1fr)]">
          {filterSidebar}

          <div className="px-5 py-6 md:px-8">
            {/* Results header */}
            <div className="mb-5 flex items-center justify-between gap-3">
              <p className="text-[0.875rem] text-[var(--ink-700)]">
                {loading
                  ? 'Chargement…'
                  : error ? 'Résultats indisponibles' : `${events.length}${hasMore ? '+' : ''} événement${events.length !== 1 ? 's' : ''} affiché${events.length !== 1 ? 's' : ''}`
                }
              </p>
              <div className="flex-shrink-0 rounded-[var(--radius-md)] border border-[var(--line-strong)] bg-white/80 px-3 py-2">
                <select
                  value={filters.sort ?? 'newest'}
                  onChange={e => updateFilter('sort', e.target.value)}
                  className="bg-transparent text-[0.75rem] text-[var(--ink-800)] focus:outline-none"
                >
                  <option value="newest">Plus récents</option>
                  <option value="popular">{t('popular')}</option>
                  <option value="date">{t('byDate')}</option>
                  <option value="cheapest">{t('cheapest')}</option>
                </select>
              </div>
            </div>

            {/* Events grid or list */}
            {error && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-white p-4 text-sm"><p>{error}</p><Button variant="outline" onClick={refresh}>Réessayer</Button></div>}
            {loading && events.length === 0 ? (
              <EventListSkeleton count={9} />
            ) : events.length === 0 && !error ? (
              <EmptyState
                icon="🔍"
                title={t('noEvents')}
                description="Essayez d'élargir votre recherche ou de modifier les filtres."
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

            {hasMore && events.length > 0 && (
              <div className="pt-8 text-center">
                <Button variant="outline" onClick={loadMore} loading={loading} disabled={loading}>Charger plus</Button>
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
    <Suspense fallback={<div className="app-page"><div className="app-frame px-5 py-8 md:px-8"><EventListSkeleton count={9} /></div></div>}>
      <ExploreContent />
    </Suspense>
  )
}
