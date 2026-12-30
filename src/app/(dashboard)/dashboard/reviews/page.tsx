'use client'

import { OrganizerShell } from '@/components/dashboard/OrganizerShell'
import { OrganizerReviews } from '@/components/events/OutingReviews'
import { EmptyState } from '@/components/ui/EmptyState'
import { useAuth } from '@/hooks/useAuth'

export default function OrganizerReviewsPage() {
  const { user } = useAuth()
  return (
    <OrganizerShell title="Avis" subtitle="Ce que vos participants disent de vos sorties">
      {user && <OrganizerReviews organizerId={user.id} empty={<EmptyState icon="⭐" title="Aucun avis reçu" description="Les avis reçus après vos sorties apparaîtront ici." />} />}
    </OrganizerShell>
  )
}
