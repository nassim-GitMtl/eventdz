'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EventReviewPanel, EventStatus } from '@/components/admin/EventReviewPanel'
import { ADMIN_EVENT_FILTERS, type AdminEventFilter } from '@/lib/admin-labels'
import { formatDate } from '@/lib/utils'
import { searchAdminEvents } from '@/services/admin'
import type { Event } from '@/types'

/** One outing in an admin list: enough to decide whether to open it. */
export function AdminEventRow({ event, now, onOpen }: { event: Event; now: number; onOpen(): void }) {
  const cover = event.images?.find(image => image.is_cover) ?? event.images?.[0]
  const organizer = event.organizer as { full_name?: string } | undefined
  const place = event.is_online ? 'En ligne' : event.wilaya?.name_fr ?? event.city?.name_fr ?? 'Lieu à préciser'
  return (
    <li>
      <button type="button" onClick={onOpen}
        className="grid w-full grid-cols-[48px_minmax(0,1fr)] items-center gap-x-4 gap-y-1 px-4 py-3 text-start transition-colors hover:bg-[var(--bg-muted)] focus-visible:bg-[var(--bg-muted)] focus-visible:outline-none md:grid-cols-[48px_minmax(0,1fr)_150px_120px_130px_64px]">
        <span className="relative row-span-2 h-12 w-12 overflow-hidden rounded-lg bg-[var(--bg-muted)] md:row-span-1">
          {cover
            ? <Image src={cover.url} alt="" fill sizes="48px" className="object-cover" />
            : <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-[var(--ink-500)]">{event.wilaya?.code ?? 'DZ'}</span>}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-[var(--ink-950)]">{event.title}</span>
          <span className="block truncate text-xs text-[var(--ink-700)]">{organizer?.full_name ?? 'Organisateur'}</span>
        </span>
        <span className="col-start-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-700)] md:contents">
          <span className="tabular-nums md:text-sm">{formatDate(event.start_date, 'fr', 'EEE d MMM · HH:mm')}</span>
          <span className="truncate md:text-sm">{place}</span>
          <EventStatus event={event} now={now} />
          <span className="tabular-nums md:text-end md:text-sm">{event.max_participants != null ? `${event.current_participants} / ${event.max_participants}` : event.current_participants}</span>
        </span>
      </button>
    </li>
  )
}

export function AdminEvents({ initialFilter = 'all', onChanged }: { initialFilter?: AdminEventFilter; onChanged?(): void }) {
  const [filter, setFilter] = useState<AdminEventFilter>(initialFilter)
  const [typed, setTyped] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [revision, setRevision] = useState(0)
  const [events, setEvents] = useState<Event[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<Event | null>(null)
  // Captured once per visit: whether each outing is over.
  const [now] = useState(() => Date.now())

  // Search after a short pause in typing.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (typed !== query) { setLoading(true); setPage(0); setQuery(typed) }
    }, 300)
    return () => clearTimeout(timer)
  }, [typed, query])

  useEffect(() => {
    let active = true
    searchAdminEvents({ filter, query, page }).then(result => {
      if (!active) return
      setEvents(current => page === 0 ? result.events : [...current, ...result.events])
      setTotal(result.total)
      setError('')
    }, () => {
      if (active) setError('Impossible de charger les sorties. Réessayez.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [filter, query, page, revision])

  const choose = (next: AdminEventFilter) => {
    if (next === filter) return
    setLoading(true); setPage(0); setFilter(next)
  }
  const reload = () => { setLoading(true); setPage(0); setRevision(value => value + 1); onChanged?.() }

  return (
    <section aria-labelledby="admin-events-title" className="space-y-4">
      <h2 id="admin-events-title" className="sr-only">Sorties</h2>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="flex flex-1 items-center gap-3 rounded-xl border border-[var(--line)] bg-white px-4 py-2.5 focus-within:border-[var(--brand)]">
          <Search className="h-4 w-4 shrink-0 text-[var(--ink-500)]" aria-hidden="true" />
          <span className="sr-only">Rechercher une sortie</span>
          <input type="search" value={typed} onChange={e => setTyped(e.target.value)} placeholder="Rechercher par titre"
            className="w-full bg-transparent text-sm text-[var(--ink-950)] placeholder:text-[var(--ink-500)] focus:outline-none" />
        </label>
        <div role="group" aria-label="Filtrer les sorties" className="-mx-3 flex gap-1 overflow-x-auto px-3 no-scrollbar lg:mx-0 lg:px-0">
          {ADMIN_EVENT_FILTERS.map(option => (
            <button key={option.key} type="button" aria-pressed={filter === option.key} onClick={() => choose(option.key)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${filter === option.key ? 'bg-[var(--ink-950)] text-white' : 'bg-[var(--bg-muted)] text-[var(--ink-700)] hover:bg-[var(--line)]'}`}>
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <p role="status" className="text-xs text-[var(--ink-500)] tabular-nums">
        {loading && page === 0 ? 'Chargement…' : `${total} sortie${total > 1 ? 's' : ''}`}
      </p>
      {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}

      {!loading && !error && events.length === 0 ? (
        <div className="rounded-2xl border border-[var(--line)] bg-white px-6 py-10 text-center">
          <p className="font-display text-xl text-[var(--ink-950)]">Aucune sortie</p>
          <p className="mt-2 text-sm text-[var(--ink-700)]">{query ? 'Aucun titre ne correspond à cette recherche.' : 'Rien dans cette catégorie pour le moment.'}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
          <div aria-hidden="true" className="hidden grid-cols-[48px_minmax(0,1fr)_150px_120px_130px_64px] gap-x-4 border-b border-[var(--line)] px-4 py-2 text-xs text-[var(--ink-500)] md:grid">
            <span /><span>Sortie</span><span>Date</span><span>Lieu</span><span>Statut</span><span className="text-end">Inscrits</span>
          </div>
          <ul className="divide-y divide-[var(--line)]">
            {events.map(event => <AdminEventRow key={event.id} event={event} now={now} onOpen={() => setSelected(event)} />)}
          </ul>
        </div>
      )}

      {events.length < total && (
        <div className="flex justify-center">
          <Button variant="outline" loading={loading && page > 0} onClick={() => { setLoading(true); setPage(value => value + 1) }}>Afficher plus</Button>
        </div>
      )}

      <EventReviewPanel event={selected} onClose={() => setSelected(null)} onChanged={reload} />
    </section>
  )
}
