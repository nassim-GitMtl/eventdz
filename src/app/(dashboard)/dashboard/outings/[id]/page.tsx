'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { Edit, Eye, QrCode } from 'lucide-react'
import { OrganizerShell } from '@/components/dashboard/OrganizerShell'
import { OutingParticipants } from '@/components/dashboard/OutingParticipants'
import { EventListSkeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { useOrganizerBoard } from '@/hooks/useOrganizerBoard'
import { useLocale } from '@/hooks/useLocale'
import { eventStatusLabel } from '@/lib/admin-labels'
import { formatDate } from '@/lib/utils'

const pill = 'inline-flex items-center gap-2 rounded-full border border-[var(--line-strong)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-800)] transition-colors hover:bg-[var(--bg-muted)]'

export default function OutingPage() {
  const id = useParams<{ id: string }>()?.id
  const [openedAt] = useState(() => Date.now())
  const router = useRouter()
  const { locale } = useLocale()
  const { events, registrations, loading, reload } = useOrganizerBoard()
  const event = events.find(row => row.id === id)
  const rows = registrations.filter(row => row.event_id === id)

  return (
    <OrganizerShell
      title={event?.title ?? 'Sortie'}
      subtitle={event && <>{formatDate(event.start_date, locale, 'EEE d MMM yyyy · HH:mm')} · {eventStatusLabel(event.status, event.end_date, openedAt)}</>}
      headerExtra={event && <>
        {event.status === 'published' && <Link href="/dashboard/check-in" className={pill}><QrCode className="h-4 w-4" aria-hidden="true" />Scanner</Link>}
        <Link href={`/events/create?edit=${event.id}`} className={pill}><Edit className="h-4 w-4" aria-hidden="true" />Modifier</Link>
        <Link href={`/events/${event.id}`} className={pill}><Eye className="h-4 w-4" aria-hidden="true" />Voir la page</Link>
      </>}
    >
      {loading ? <EventListSkeleton count={4} />
        : !event ? <EmptyState icon="📅" title="Sortie introuvable" description="Cette sortie n’existe pas ou ne vous appartient pas."
          action={{ label: 'Voir mes sorties', onClick: () => router.push('/dashboard/outings') }} />
        : <OutingParticipants event={event} registrations={rows} onChanged={reload} />}
    </OrganizerShell>
  )
}
