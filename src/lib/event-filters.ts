import type { FilterState } from '@/types'

const positiveId = (value: string | null) => value && /^[1-9]\d{0,5}$/.test(value) ? Number(value) : null

export function validFilterDate(value: string | null): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null
}

export function eventDateBoundary(value: string, end = false) {
  const day = validFilterDate(value)
  return day ? `${day}T${end ? '23:59:59.999' : '00:00:00.000'}+01:00` : value
}

/** Builds an ILIKE "contains" pattern that matches the search text literally. */
export function containsPattern(search: string) {
  return `%${search.replace(/[\\%_]/g, '\\$&')}%`
}

export function parseEventFilters(params: Pick<URLSearchParams, 'get'>): Partial<FilterState> {
  const sort = params.get('sort')
  const gender = params.get('gender')
  return {
    search: (params.get('q') ?? '').slice(0, 200),
    category_id: positiveId(params.get('category')), wilaya_id: positiveId(params.get('wilaya')),
    is_free: params.get('price') === 'free' ? true : params.get('price') === 'paid' ? false : null,
    is_online: params.get('format') === 'online' ? true : params.get('format') === 'in-person' ? false : null,
    is_family_friendly: params.get('family') === '1' ? true : null,
    verified_only: params.get('verified') === '1',
    gender: gender === 'male' || gender === 'female' ? gender : null,
    date_from: validFilterDate(params.get('from')), date_to: validFilterDate(params.get('to')),
    sort: sort === 'popular' || sort === 'date' || sort === 'cheapest' ? sort : 'newest',
    view: params.get('view') === 'list' ? 'list' : 'grid',
  }
}

export function eventFiltersUrl(filters: Partial<FilterState>) {
  const params = new URLSearchParams()
  if (filters.search?.trim()) params.set('q', filters.search.trim().slice(0, 200))
  if (filters.category_id) params.set('category', String(filters.category_id))
  if (filters.wilaya_id) params.set('wilaya', String(filters.wilaya_id))
  if (filters.is_free != null) params.set('price', filters.is_free ? 'free' : 'paid')
  if (filters.is_online != null) params.set('format', filters.is_online ? 'online' : 'in-person')
  if (filters.is_family_friendly) params.set('family', '1')
  if (filters.verified_only) params.set('verified', '1')
  if (filters.gender) params.set('gender', filters.gender)
  if (validFilterDate(filters.date_from ?? null)) params.set('from', filters.date_from!)
  if (validFilterDate(filters.date_to ?? null)) params.set('to', filters.date_to!)
  if (filters.sort && filters.sort !== 'newest') params.set('sort', filters.sort)
  if (filters.view === 'list') params.set('view', 'list')
  return `/explore${params.size ? `?${params}` : ''}`
}
