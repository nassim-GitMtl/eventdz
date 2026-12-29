import { Skeleton, EventListSkeleton } from '@/components/ui/Skeleton'

// Mirrors the shell: the forest sidebar holds its place at lg+ while the page loads.
export default function DashboardLoading() {
  return (
    <div className="lg:ps-[248px]" role="status" aria-label="Chargement du tableau de bord">
      <div className="fixed inset-y-0 start-0 hidden w-[248px] bg-[var(--forest)] lg:block" />
      <div className="page-shell space-y-6 py-6 lg:py-10">
        <Skeleton className="h-12 w-64" />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <EventListSkeleton count={3} />
        <span className="sr-only">Chargement…</span>
      </div>
    </div>
  )
}
