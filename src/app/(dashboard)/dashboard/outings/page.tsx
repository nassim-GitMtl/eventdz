'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CalendarPlus, Edit, Eye, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { OrganizerShell } from '@/components/dashboard/OrganizerShell'
import { RepeatOutingModal } from '@/components/dashboard/RepeatOutingModal'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { EventListSkeleton } from '@/components/ui/Skeleton'
import { useOrganizerBoard } from '@/hooks/useOrganizerBoard'
import { useLocale } from '@/hooks/useLocale'
import { eventStatusLabel } from '@/lib/admin-labels'
import { paymentBalance } from '@/lib/payment-balance'
import { createSupabaseClient } from '@/lib/supabase'
import { formatDate, getEventStatusColor } from '@/lib/utils'
import type { Event, OrganizerRegistration } from '@/types'

const ACCEPTED = ['approved', 'payment_pending', 'paid', 'confirmed', 'checked_in']
const icon = 'icon-btn h-9 w-9 text-[var(--ink-500)] hover:text-[var(--ink-950)]'

function counts(event: Event, registrations: OrganizerRegistration[]) {
  const rows = registrations.filter(r => r.event_id === event.id)
  const accepted = rows.filter(r => ACCEPTED.includes(r.status))
  return {
    accepted: accepted.length,
    pending: rows.filter(r => r.status === 'pending').length,
    unpaid: event.pricing_type === 'free' ? 0 : accepted.filter(r => paymentBalance(r.event, r.amount_paid, r.extras_total).rest > 0).length,
  }
}

export default function OutingsPage() {
  const router = useRouter()
  const { t, locale } = useLocale()
  const { events, registrations, loading, reload } = useOrganizerBoard()
  const [openedAt] = useState(() => Date.now())
  const [repeatFor, setRepeatFor] = useState<Event | null>(null)

  const upcoming = events.filter(e => ['published', 'full', 'closed'].includes(e.status) && Date.parse(e.end_date) > openedAt)
    .sort((a, b) => a.start_date.localeCompare(b.start_date))
  const drafts = events.filter(e => ['draft', 'pending_approval'].includes(e.status))
  const past = events.filter(e => !upcoming.includes(e) && !drafts.includes(e) && e.status !== 'archived')

  const handleDelete = async (event: Event) => {
    if (!confirm('Retirer cet événement ? Il ne sera plus visible dans vos brouillons.')) return
    try {
      // Only administrators may DELETE events (RLS), so organizers archive instead.
      // A blocked write returns zero rows rather than an error: require one row back.
      await createSupabaseClient().from('events').update({ status: 'archived', updated_at: new Date().toISOString() })
        .eq('id', event.id).select('id').single().throwOnError()
      toast.success('Événement retiré')
      reload()
    } catch { toast.error(t('somethingWentWrong')) }
  }

  const row = (event: Event, draft: boolean) => {
    const c = counts(event, registrations)
    const meta = [
      formatDate(event.start_date, locale, 'EEE d MMM yyyy'),
      !draft && `${c.accepted} inscrit${c.accepted > 1 ? 's' : ''}`,
      c.pending > 0 && `${c.pending} à accepter`,
      c.unpaid > 0 && `${c.unpaid} impayé${c.unpaid > 1 ? 's' : ''}`,
    ].filter(Boolean).join(' · ')
    return (
      <li key={event.id} className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              {draft ? <Badge variant={event.status === 'pending_approval' ? 'warning' : 'default'}>{event.status === 'pending_approval' ? 'En attente de modération' : 'Brouillon'}</Badge>
                : <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getEventStatusColor(event.status)}`}>{eventStatusLabel(event.status, event.end_date, openedAt)}</span>}
            </div>
            {draft ? <h3 className="truncate font-semibold text-[var(--ink-950)]">{event.title}</h3>
              : <Link href={`/dashboard/outings/${event.id}`} className="block truncate font-semibold text-[var(--ink-950)] underline-offset-2 hover:underline">{event.title}</Link>}
            <p className="mt-0.5 text-sm tabular-nums text-[var(--ink-700)]">{meta}</p>
          </div>
          <div className="flex shrink-0 gap-1">
            {!draft && <Link href={`/events/${event.id}`} aria-label={`Voir ${event.title}`} title="Voir" className={icon}><Eye className="h-4 w-4" aria-hidden="true" /></Link>}
            <Link href={`/events/create?edit=${event.id}`} aria-label={`Modifier ${event.title}`} title="Modifier" className={icon}><Edit className="h-4 w-4" aria-hidden="true" /></Link>
            {!draft && <button type="button" onClick={() => setRepeatFor(event)} aria-label={`Nouvelle date pour ${event.title}`} title="Nouvelle date" className={icon}><CalendarPlus className="h-4 w-4" aria-hidden="true" /></button>}
            {draft && <button type="button" onClick={() => handleDelete(event)} aria-label={`Retirer ${event.title}`} title="Retirer" className="icon-btn h-9 w-9 text-[var(--danger)] hover:bg-[var(--danger-soft)]"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>}
          </div>
        </div>
      </li>
    )
  }

  const section = (title: string, list: Event[], draft = false) => list.length > 0 && (
    <section aria-label={title} className="mb-8">
      <h2 className="mb-3 text-sm font-semibold text-[var(--ink-700)]">{title} <span className="tabular-nums text-[var(--ink-500)]">{list.length}</span></h2>
      <ul className="space-y-3">{list.map(event => row(event, draft))}</ul>
    </section>
  )

  return (
    <OrganizerShell title="Sorties" subtitle="Vos sorties à venir, vos brouillons et vos sorties passées">
      {loading ? <EventListSkeleton count={4} />
        : events.filter(e => e.status !== 'archived').length === 0 ? (
          <EmptyState icon="📅" title="Aucune sortie" description="Créez votre première sortie et partagez-la avec la communauté."
            action={{ label: t('createEvent'), onClick: () => router.push('/events/create') }} />
        ) : <>
          {section('À venir', upcoming)}
          {section('Brouillons', drafts, true)}
          {section('Passées', past)}
        </>}
      <RepeatOutingModal event={repeatFor} onClose={() => setRepeatFor(null)} />
    </OrganizerShell>
  )
}
