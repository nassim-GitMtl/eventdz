'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/Button'
import { EventReviewPanel } from '@/components/admin/EventReviewPanel'
import { useAuth } from '@/hooks/useAuth'
import { formatDate } from '@/lib/utils'
import { getAdminEvent, getAdminReports, setReportStatus, type AdminReport } from '@/services/admin'
import type { Event } from '@/types'

export type ReportedMember = { user_id: string; full_name: string }

interface AdminReportsProps {
  onWarn(member: ReportedMember): void
  onBan(member: ReportedMember): void
  onChanged(): void
}

/** Open reports with what they point at, and the actions that settle them. */
export function AdminReports({ onWarn, onBan, onChanged }: AdminReportsProps) {
  const { user } = useAuth()
  const [reports, setReports] = useState<AdminReport[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState<string | null>(null)
  const [selected, setSelected] = useState<Event | null>(null)

  useEffect(() => {
    let active = true
    getAdminReports().then(rows => { if (active) { setReports(rows); setError('') } },
      () => { if (active) setError('Impossible de charger les signalements. Réessayez.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [revision])

  const refresh = () => { setLoading(true); setRevision(value => value + 1); onChanged() }

  const settle = async (report: AdminReport, status: 'resolved' | 'dismissed') => {
    if (!user) return
    setBusy(report.id)
    try {
      await setReportStatus(report.id, status, user.id)
      toast.success(status === 'resolved' ? 'Signalement résolu' : 'Signalement classé sans suite')
      refresh()
    } catch {
      toast.error('L’action n’a pas abouti. Réessayez.')
    } finally {
      setBusy(null)
    }
  }

  const examine = async (eventId: string) => {
    setBusy(eventId)
    try {
      setSelected(await getAdminEvent(eventId))
    } catch {
      toast.error('Sortie introuvable.')
    } finally {
      setBusy(null)
    }
  }

  if (loading) return <p role="status" className="text-sm text-[var(--ink-500)]">Chargement…</p>
  if (error) return <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>
  if (!reports.length) {
    return (
      <div className="rounded-2xl border border-[var(--line)] bg-white px-6 py-10 text-center">
        <p className="font-display text-xl text-[var(--ink-950)]">Aucun signalement ouvert</p>
        <p className="mt-2 text-sm text-[var(--ink-700)]">Les signalements des membres apparaîtront ici.</p>
      </div>
    )
  }

  return (
    <>
      <ul className="space-y-3">
        {reports.map(report => (
          <li key={report.id} className="rounded-2xl border border-[var(--line)] bg-white p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-[var(--ink-950)]">{report.reason}</p>
              <p className="text-xs tabular-nums text-[var(--ink-500)]">{formatDate(report.created_at, 'fr', 'd MMM yyyy · HH:mm')}</p>
            </div>
            {report.description && <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--ink-700)]">{report.description}</p>}
            <dl className="mt-3 grid gap-2 text-xs text-[var(--ink-700)] sm:grid-cols-2">
              <div>
                <dt className="text-[var(--ink-500)]">Concerne</dt>
                <dd className="text-sm text-[var(--ink-950)]">
                  {report.event_id ? `Sortie « ${report.event_title ?? 'supprimée'} »` : report.user_id ? report.member_name ?? 'Membre supprimé' : 'Non précisé'}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--ink-500)]">Signalé par</dt>
                <dd className="text-sm text-[var(--ink-950)]">{report.reporter_name ?? 'Membre'}</dd>
              </div>
            </dl>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--line)] pt-3">
              {report.event_id && report.event_title && (
                <Button size="sm" variant="outline" loading={busy === report.event_id} onClick={() => examine(report.event_id!)}>Examiner la sortie</Button>
              )}
              {report.user_id && report.member_name && (
                <>
                  <Button size="sm" variant="outline" onClick={() => onWarn({ user_id: report.user_id!, full_name: report.member_name! })}>Avertir</Button>
                  <Button size="sm" variant="outline" onClick={() => onBan({ user_id: report.user_id!, full_name: report.member_name! })}>Suspendre</Button>
                </>
              )}
              <span className="ms-auto flex gap-2">
                <Button size="sm" variant="ghost" disabled={busy === report.id} onClick={() => settle(report, 'dismissed')}>Classer sans suite</Button>
                <Button size="sm" loading={busy === report.id} onClick={() => settle(report, 'resolved')}>Résolu</Button>
              </span>
            </div>
          </li>
        ))}
      </ul>
      <EventReviewPanel event={selected} onClose={() => setSelected(null)} onChanged={refresh} />
    </>
  )
}
