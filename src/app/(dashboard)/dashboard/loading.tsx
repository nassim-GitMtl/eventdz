import { Skeleton, EventListSkeleton } from '@/components/ui/Skeleton'

export default function DashboardLoading() {
  return (
    <div className="page-shell space-y-6 py-6" role="status" aria-label="Chargement du tableau de bord">
      <Skeleton className="h-9 w-56" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
      </div>
      <EventListSkeleton count={3} />
      <span className="sr-only">Chargement…</span>
    </div>
  )
}
