'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { Archive, Ban, Edit, Eye, QrCode } from 'lucide-react'
import toast from 'react-hot-toast'
import { OrganizerShell } from '@/components/dashboard/OrganizerShell'
import { OutingParticipants } from '@/components/dashboard/OutingParticipants'
import { EventListSkeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { useOrganizerBoard } from '@/hooks/useOrganizerBoard'
import { useLocale } from '@/hooks/useLocale'
import { eventStatusLabel } from '@/lib/admin-labels'
import { formatDate } from '@/lib/utils'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { createSupabaseClient } from '@/lib/supabase'
import { errorMessage } from '@/lib/error-message'
import { outingEndAction } from '@/lib/outing-actions'

const pill = 'inline-flex items-center gap-2 rounded-full border border-[var(--line-strong)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-800)] transition-colors hover:bg-[var(--bg-muted)]'

export default function OutingPage() {
  const id = useParams<{ id: string }>()?.id
  const [openedAt] = useState(() => Date.now())
  const router = useRouter()
  const { locale } = useLocale()
  const { events, registrations, loading, reload } = useOrganizerBoard()
  const event = events.find(row => row.id === id)
  const rows = registrations.filter(row => row.event_id === id)
  const [confirming, setConfirming] = useState<'cancel' | 'archive' | null>(null)
  const [busy, setBusy] = useState(false)
  const endAction = event ? outingEndAction(event, openedAt) : null
  // The same people the database notifies when an outing is cancelled.
  const toWarn = rows.filter(row => ['pending', 'waitlisted', 'approved', 'payment_pending', 'paid', 'confirmed', 'checked_in'].includes(row.status)).length

  const takeDown = async () => {
    if (!event || !confirming || busy) return
    const next = confirming === 'cancel' ? 'cancelled' as const : 'archived' as const
    setBusy(true)
    try {
      await createSupabaseClient().from('events').update({ status: next, updated_at: new Date().toISOString() })
        .eq('id', event.id).select('id').single().throwOnError()
      setConfirming(null)
      if (next === 'cancelled') {
        toast.success(toWarn ? 'Sortie annulée. Les inscrits ont été prévenus.' : 'Sortie annulée.')
        reload()
      } else {
        toast.success('Sortie archivée.')
        router.push('/dashboard/outings')
      }
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <OrganizerShell
      title={event?.title ?? 'Sortie'}
      subtitle={event && <>{formatDate(event.start_date, locale, 'EEE d MMM yyyy · HH:mm')} · {eventStatusLabel(event.status, event.end_date, openedAt)}</>}
      headerExtra={event && <>
        {event.status === 'published' && <Link href="/dashboard/check-in" className={pill}><QrCode className="h-4 w-4" aria-hidden="true" />Scanner</Link>}
        <Link href={`/events/create?edit=${event.id}`} className={pill}><Edit className="h-4 w-4" aria-hidden="true" />Modifier</Link>
        <Link href={`/events/${event.id}`} className={pill}><Eye className="h-4 w-4" aria-hidden="true" />Voir la page</Link>
        {endAction === 'cancel' && <button type="button" className={`${pill} text-[var(--danger)]`} onClick={() => setConfirming('cancel')}><Ban className="h-4 w-4" aria-hidden="true" />Annuler la sortie</button>}
        {endAction === 'archive' && <button type="button" className={pill} onClick={() => setConfirming('archive')}><Archive className="h-4 w-4" aria-hidden="true" />Archiver la sortie</button>}
      </>}
    >
      {loading ? <EventListSkeleton count={4} />
        : !event ? <EmptyState icon="📅" title="Sortie introuvable" description="Cette sortie n’existe pas ou ne vous appartient pas."
          action={{ label: 'Voir mes sorties', onClick: () => router.push('/dashboard/outings') }} />
        : <OutingParticipants event={event} registrations={rows} onChanged={reload} />}
      {event && <Modal isOpen={confirming !== null} onClose={() => { if (!busy) setConfirming(null) }} size="sm"
        title={confirming === 'cancel' ? 'Annuler la sortie ?' : 'Archiver la sortie ?'}>
        <p className="text-sm text-[var(--ink-700)]">
          {confirming === 'cancel'
            ? (toWarn ? `« ${event.title} » sera annulée. Les ${toWarn} inscrits seront prévenus par notification.` : `« ${event.title} » sera annulée. Personne n’est encore inscrit.`)
            : `« ${event.title} » disparaîtra de vos listes et du site.`}
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" disabled={busy} onClick={() => setConfirming(null)}>Retour</Button>
          <Button variant={confirming === 'cancel' ? 'danger' : 'primary'} loading={busy} onClick={takeDown}>
            {confirming === 'cancel' ? 'Annuler la sortie' : 'Archiver la sortie'}
          </Button>
        </div>
      </Modal>}
    </OrganizerShell>
  )
}
