/**
 * What an organizer can do to take an outing down.
 * Cancelling is for published outings still to come: the database then tells every
 * registered member (notify_participants_on_change only fires from 'published').
 * Archiving hides drafts, outings in moderation, cancelled and past outings.
 */
export function outingEndAction(event: { status: string; end_date: string }, now: number): 'cancel' | 'archive' | null {
  if (event.status === 'archived') return null
  const ended = Date.parse(event.end_date) <= now
  if (event.status === 'published') return ended ? 'archive' : 'cancel'
  if (['full', 'closed'].includes(event.status)) return ended ? 'archive' : null
  return 'archive'
}
