import { Skeleton } from '@/components/ui/Skeleton'

// Shown instantly while the event is fetched on the server.
export default function EventLoading() {
  return (
    <div className="page-shell py-6" role="status" aria-label="Chargement de l'événement">
      <Skeleton className="h-64 w-full rounded-[var(--radius-2xl)] sm:h-80" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-4">
          <Skeleton className="h-6 w-28 rounded-full" />
          <Skeleton className="h-9 w-3/4" />
          <Skeleton className="h-4 w-1/2 rounded-full" />
          <div className="space-y-2 pt-4">
            <Skeleton className="h-4 w-full rounded-full" />
            <Skeleton className="h-4 w-full rounded-full" />
            <Skeleton className="h-4 w-2/3 rounded-full" />
          </div>
        </div>
        <div className="surface-card space-y-3 rounded-[var(--radius-2xl)] p-5">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-4 w-full rounded-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </div>
      <span className="sr-only">Chargement…</span>
    </div>
  )
}
