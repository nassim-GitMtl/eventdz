'use client'

import { OrganizerShell } from '@/components/dashboard/OrganizerShell'
import { BillingPanel } from '@/components/dashboard/BillingPanel'
import { useOrganizerBoard } from '@/hooks/useOrganizerBoard'

export default function SubscriptionPage() {
  const { events, loading } = useOrganizerBoard()
  return <OrganizerShell title="Abonnement et mises à la une">
    {loading ? 'Chargement…' : <BillingPanel events={events} />}
  </OrganizerShell>
}
