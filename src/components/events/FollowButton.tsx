'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BellPlus, BellRing } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '@/hooks/useAuth'
import { getFollowState, setFollowing } from '@/services/events'
import { errorMessage } from '@/lib/error-message'
import { cn } from '@/lib/utils'

/** Follow an organizer to be notified when they publish a new outing. */
export function FollowButton({ organizerId, organizerName, showCount = false, className }: {
  organizerId: string; organizerName: string; showCount?: boolean; className?: string
}) {
  const { user } = useAuth()
  const router = useRouter()
  const userId = user?.id
  const [state, setState] = useState<{ count: number; following: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    getFollowState(organizerId, userId).then(next => { if (active) setState(next) }, () => { if (active) setState({ count: 0, following: false }) })
    return () => { active = false }
  }, [organizerId, userId])

  if (userId === organizerId) return null

  const toggle = async () => {
    if (!userId) { router.push(`/login?redirectTo=${encodeURIComponent(window.location.pathname)}`); return }
    if (busy || !state) return
    const follow = !state.following
    setBusy(true)
    setState({ following: follow, count: Math.max(0, state.count + (follow ? 1 : -1)) })
    try {
      await setFollowing(organizerId, userId, follow)
      toast.success(follow ? `Vous serez prévenu des prochaines sorties de ${organizerName}` : `Vous ne suivez plus ${organizerName}`)
    } catch (error) {
      setState(state)
      toast.error(errorMessage(error, 'Action impossible pour le moment.'))
    } finally { setBusy(false) }
  }

  const following = !!state?.following
  return <button type="button" onClick={toggle} disabled={busy || !state} aria-pressed={following}
    aria-label={following ? `Ne plus suivre ${organizerName}` : `Suivre ${organizerName}`}
    className={cn('inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-[var(--radius-md)] px-3 text-xs font-semibold transition-colors disabled:opacity-60',
      following ? 'border border-[var(--line-strong)] bg-white text-[var(--ink-800)] hover:bg-[var(--bg-muted)]' : 'bg-[var(--ink-950)] text-white hover:bg-[var(--ink-800)]', className)}>
    {following ? <BellRing className="h-3.5 w-3.5" aria-hidden="true" /> : <BellPlus className="h-3.5 w-3.5" aria-hidden="true" />}
    {following ? 'Suivi' : 'Suivre'}
    {showCount && state && state.count > 0 && <span className={cn('tabular-nums', following ? 'text-[var(--ink-500)]' : 'text-white/70')}>· {state.count}</span>}
  </button>
}
