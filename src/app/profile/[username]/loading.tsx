import { ProfileSkeleton } from '@/components/ui/Skeleton'

export default function PublicProfileLoading() {
  return (
    <div className="page-shell py-6" role="status" aria-label="Chargement du profil">
      <div className="surface-card rounded-[var(--radius-2xl)]"><ProfileSkeleton /></div>
      <span className="sr-only">Chargement…</span>
    </div>
  )
}
