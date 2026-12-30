'use client'

import { OrganizerShell } from '@/components/dashboard/OrganizerShell'
import { useOrganizerBoard } from '@/hooks/useOrganizerBoard'

export default function OrganizerStatsPage() {
  const { events } = useOrganizerBoard()
  const published = events.filter(e => !['draft', 'pending_approval', 'archived'].includes(e.status))
  // Only outings with a set number of places can fill up.
  const limited = published.filter(e => (e.max_participants ?? 0) > 0)
  const places = limited.reduce((sum, e) => sum + (e.max_participants ?? 0), 0)
  const stats = [
    { label: 'Vues totales', value: events.reduce((sum, e) => sum + (e.views_count ?? 0), 0).toLocaleString('fr-FR') },
    { label: 'Sauvegardes', value: events.reduce((sum, e) => sum + (e.saves_count ?? 0), 0).toLocaleString('fr-FR') },
    { label: 'Taux de remplissage', value: places ? `${Math.round(limited.reduce((sum, e) => sum + e.current_participants, 0) / places * 100)} %` : '—' },
  ]
  return (
    <OrganizerShell title="Statistiques" subtitle="Vues, sauvegardes et remplissage de vos sorties">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {stats.map(stat => (
          <div key={stat.label} className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-5">
            <p className="text-xs font-medium text-[var(--ink-700)]">{stat.label}</p>
            <p className="mt-2 font-display text-[2rem] leading-none tabular-nums text-[var(--ink-950)]">{stat.value}</p>
          </div>
        ))}
      </div>
    </OrganizerShell>
  )
}
