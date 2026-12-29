'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { AdminEventRow } from '@/components/admin/AdminEvents'
import { EventReviewPanel } from '@/components/admin/EventReviewPanel'
import type { AdminTab } from '@/lib/admin-labels'
import { formatDate } from '@/lib/utils'
import { getAdminQueue, type AdminReport } from '@/services/admin'
import type { Event } from '@/types'

function Section({ title, count, action, children }: { title: string; count: number; action?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
      <header className="flex items-center gap-3 border-b border-[var(--line)] px-4 py-3">
        <h3 className="text-sm font-semibold text-[var(--ink-950)]">{title}</h3>
        <span className="text-xs tabular-nums text-[var(--ink-500)]">{count}</span>
        {action && <span className="ms-auto">{action}</span>}
      </header>
      {children}
    </section>
  )
}

interface AdminQueueProps {
  counts: { members: number; upcoming: number }
  onOpenTab(tab: AdminTab): void
  onChanged(): void
}

/** What waits for an admin, oldest first. */
export function AdminQueue({ counts, onOpenTab, onChanged }: AdminQueueProps) {
  const [events, setEvents] = useState<Event[]>([])
  const [organizerRequests, setOrganizerRequests] = useState(0)
  const [reports, setReports] = useState<AdminReport[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [selected, setSelected] = useState<Event | null>(null)
  const [now] = useState(() => Date.now())

  useEffect(() => {
    let active = true
    getAdminQueue().then(queue => {
      if (!active) return
      setEvents(queue.events); setOrganizerRequests(queue.organizerRequests); setReports(queue.reports); setError('')
    }, () => {
      if (active) setError('Impossible de charger la liste. Réessayez.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [revision])

  const nothing = !loading && !error && events.length === 0 && organizerRequests === 0 && reports.length === 0

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--ink-700)] tabular-nums">
        {counts.members} membre{counts.members > 1 ? 's' : ''} · {counts.upcoming} sortie{counts.upcoming > 1 ? 's' : ''} à venir
      </p>
      {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
      {loading && <p role="status" className="text-sm text-[var(--ink-500)]">Chargement…</p>}

      {nothing && (
        <div className="rounded-2xl border border-[var(--line)] bg-white px-6 py-10 text-center">
          <p className="font-display text-xl text-[var(--ink-950)]">Rien à traiter</p>
          <p className="mt-2 text-sm text-[var(--ink-700)]">Les sorties à examiner, les demandes organisateur et les signalements apparaîtront ici.</p>
        </div>
      )}

      {events.length > 0 && (
        <Section title="Sorties à examiner" count={events.length}
          action={<button type="button" onClick={() => onOpenTab('events')} className="text-xs font-semibold text-[var(--brand-dark)]">Toutes les sorties</button>}>
          <ul className="divide-y divide-[var(--line)]">
            {events.map(event => <AdminEventRow key={event.id} event={event} now={now} onOpen={() => setSelected(event)} />)}
          </ul>
        </Section>
      )}

      {organizerRequests > 0 && (
        <Section title="Demandes organisateur" count={organizerRequests}
          action={<Button size="sm" variant="outline" onClick={() => onOpenTab('organizers')}>Examiner</Button>}>
          <p className="px-4 py-3 text-sm text-[var(--ink-700)]">
            {organizerRequests > 1 ? `${organizerRequests} personnes attendent` : 'Une personne attend'} l’accès organisateur.
          </p>
        </Section>
      )}

      {reports.length > 0 && (
        <Section title="Signalements" count={reports.length}
          action={<Button size="sm" variant="outline" onClick={() => onOpenTab('reports')}>Traiter</Button>}>
          <ul className="divide-y divide-[var(--line)]">
            {reports.map(report => (
              <li key={report.id} className="px-4 py-3">
                <p className="text-sm font-semibold text-[var(--ink-950)]">{report.reason}</p>
                <p className="truncate text-xs text-[var(--ink-700)]">
                  {report.event_title ? `Sortie « ${report.event_title} »` : report.member_name ? `Membre ${report.member_name}` : 'Cible supprimée'}
                  {' · '}{formatDate(report.created_at, 'fr', 'd MMM · HH:mm')}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <EventReviewPanel event={selected} onClose={() => setSelected(null)}
        onChanged={() => { setLoading(true); setRevision(value => value + 1); onChanged() }} />
    </div>
  )
}
