'use client'

import { useEffect, useState } from 'react'
import { formatDate } from '@/lib/utils'
import { getAdminActivity, type AdminActivityRow } from '@/services/admin'

/** Who did what, newest first. */
export function AdminActivity() {
  const [rows, setRows] = useState<AdminActivityRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getAdminActivity().then(result => { if (active) setRows(result) },
      () => { if (active) setError('Impossible de charger l’activité. Réessayez.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  if (loading) return <p role="status" className="text-sm text-[var(--ink-500)]">Chargement…</p>
  if (error) return <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>
  if (!rows.length) {
    return (
      <div className="rounded-2xl border border-[var(--line)] bg-white px-6 py-10 text-center">
        <p className="font-display text-xl text-[var(--ink-950)]">Aucune action enregistrée</p>
        <p className="mt-2 text-sm text-[var(--ink-700)]">Chaque décision prise ici sera inscrite dans ce journal.</p>
      </div>
    )
  }

  return (
    <ol className="divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
      {rows.map(row => (
        <li key={row.id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-baseline sm:gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-[var(--ink-950)]">{row.sentence}</p>
            {row.reason && <p className="mt-0.5 text-xs text-[var(--ink-700)]">Motif : {row.reason}</p>}
          </div>
          {row.created_at && <time dateTime={row.created_at} className="shrink-0 text-xs tabular-nums text-[var(--ink-500)]">{formatDate(row.created_at, 'fr', 'd MMM · HH:mm')}</time>}
        </li>
      ))}
    </ol>
  )
}
