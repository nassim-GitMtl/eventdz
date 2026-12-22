// Saved Explore searches, kept on the device (no account or database needed).
import type { FilterState } from '@/types'

export interface SavedSearch { url: string; label: string }

export const SAVED_SEARCHES_KEY = 'eventdz-saved-searches'
export const MAX_SAVED_SEARCHES = 8
const CHANGE_EVENT = 'eventdz-saved-searches-change'

/** Short human label, e.g. « randonnée » · Randonnée · Béjaïa · Gratuit */
export function savedSearchLabel(filters: Partial<FilterState>, names: { category?: string; wilaya?: string } = {}) {
  const parts = [
    filters.search?.trim() ? `« ${filters.search.trim().slice(0, 40)} »` : null,
    names.category ?? null,
    names.wilaya ?? null,
    filters.is_free === true ? 'Gratuit' : filters.is_free === false ? 'Payant' : null,
    filters.is_online === true ? 'En ligne' : filters.is_online === false ? 'Présentiel' : null,
    filters.is_family_friendly ? 'Famille' : null,
    filters.date_from || filters.date_to ? 'Dates choisies' : null,
  ].filter(Boolean)
  return parts.length ? parts.join(' · ') : 'Recherche'
}

/** Keeps only well-formed internal Explore links, newest first, without duplicates. */
export function parseSavedSearches(raw: string | null): SavedSearch[] {
  try {
    const value: unknown = JSON.parse(raw ?? '[]')
    if (!Array.isArray(value)) return []
    const seen = new Set<string>()
    return value.filter((item): item is SavedSearch =>
      !!item && typeof item === 'object' && typeof item.url === 'string' && typeof item.label === 'string' &&
      /^\/explore\?[^\s#]{1,600}$/.test(item.url) && item.label.length <= 120 && !seen.has(item.url) && !!seen.add(item.url),
    ).slice(0, MAX_SAVED_SEARCHES)
  } catch { return [] }
}

export function addSavedSearch(list: SavedSearch[], entry: SavedSearch) {
  return [entry, ...list.filter(item => item.url !== entry.url)].slice(0, MAX_SAVED_SEARCHES)
}

// ── Browser store (for useSyncExternalStore) ────────────────────────────
export function readSavedSearchesRaw() {
  try { return localStorage.getItem(SAVED_SEARCHES_KEY) ?? '[]' } catch { return '[]' }
}

export function writeSavedSearches(list: SavedSearch[]) {
  try { localStorage.setItem(SAVED_SEARCHES_KEY, JSON.stringify(list)) } catch { return false }
  window.dispatchEvent(new Event(CHANGE_EVENT))
  return true
}

export function subscribeSavedSearches(listener: () => void) {
  const onStorage = (event: StorageEvent) => { if (event.key === SAVED_SEARCHES_KEY) listener() }
  window.addEventListener('storage', onStorage)
  window.addEventListener(CHANGE_EVENT, listener)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(CHANGE_EVENT, listener)
  }
}
