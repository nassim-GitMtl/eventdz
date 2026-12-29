'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Star } from 'lucide-react'
import toast from 'react-hot-toast'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/hooks/useAuth'
import { useLocale } from '@/hooks/useLocale'
import { deleteReview, getEventReviews, getOrganizerReviews, saveReview } from '@/services/events'
import { errorMessage } from '@/lib/error-message'
import { REVIEW_COMMENT_MAX, REVIEW_TAGS, canReviewOuting, ratingLabel, reviewCountLabel, reviewSummary } from '@/lib/reviews'
import { cn, formatDate } from '@/lib/utils'
import type { Event, EventParticipant, PublicProfile, Review } from '@/types'

export function Stars({ rating, className }: { rating: number; className?: string }) {
  return <span className={cn('inline-flex items-center gap-0.5', className)} role="img" aria-label={`${rating} sur 5`}>
    {[1, 2, 3, 4, 5].map(value => <Star key={value} aria-hidden="true"
      className={cn('h-3.5 w-3.5', value <= rating + 0.25 ? 'fill-[var(--brand)] text-[var(--brand)]' : 'text-[var(--line-strong)]')} />)}
  </span>
}

export function ReviewItem({ review, mine, actions, showEvent }: { review: Review; mine?: boolean; actions?: React.ReactNode; showEvent?: boolean }) {
  const { locale } = useLocale()
  const name = review.reviewer?.full_name ?? 'Membre EventDZ'
  return <li className="py-4">
    <div className="flex items-start gap-3">
      <Avatar src={review.reviewer?.avatar_url} name={name} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <p className="text-sm font-semibold text-[var(--ink-950)]">{mine ? 'Votre avis' : name}</p>
          <time dateTime={review.created_at} className="text-xs text-[var(--ink-500)]">{formatDate(review.created_at, locale, 'd MMMM yyyy')}</time>
        </div>
        <div className="mt-1 flex items-center gap-2">
          <Stars rating={review.rating} />
          <span className="text-xs text-[var(--ink-700)]">{ratingLabel(review.rating)}</span>
        </div>
        {showEvent && review.event_title && <Link href={`/events/${review.event_id}`} className="mt-1 block truncate text-xs text-[var(--brand-dark)] hover:underline">{review.event_title}</Link>}
        {review.comment && <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--ink-800)]">{review.comment}</p>}
        {review.tags?.length > 0 && <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Points forts">
          {review.tags.map(tag => <li key={tag} className="rounded-full bg-[var(--bg-muted)] px-2.5 py-1 text-xs text-[var(--ink-700)]">{tag}</li>)}
        </ul>}
        {actions}
      </div>
    </div>
  </li>
}

function ReviewForm({ initial, busy, onSubmit, onCancel }: {
  initial?: Review
  busy: boolean
  onSubmit: (values: { rating: number; comment: string; tags: string[] }) => void
  onCancel?: () => void
}) {
  const [rating, setRating] = useState(initial?.rating ?? 0)
  const [comment, setComment] = useState(initial?.comment ?? '')
  const [tags, setTags] = useState<string[]>(initial?.tags ?? [])
  const [missingRating, setMissingRating] = useState(false)
  return <form className="rounded-[var(--radius-xl)] bg-white p-4 sm:p-5" onSubmit={event => {
    event.preventDefault()
    if (!rating) { setMissingRating(true); return }
    onSubmit({ rating, comment, tags })
  }}>
    <fieldset aria-describedby={missingRating ? 'review-rating-missing' : undefined}>
      <legend className="text-sm font-semibold text-[var(--ink-950)]">{initial ? 'Modifier votre avis' : 'Votre note'}</legend>
      <div className="mt-2 flex items-center gap-3">
        <div className="flex">
          {[1, 2, 3, 4, 5].map(value => <label key={value} className="cursor-pointer rounded-md p-1 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--brand-dark)]">
            <input type="radio" name="rating" value={value} checked={rating === value} className="sr-only"
              onChange={() => { setRating(value); setMissingRating(false) }} aria-label={`${value} sur 5, ${ratingLabel(value)}`} />
            <Star aria-hidden="true" className={cn('h-7 w-7 transition-colors', value <= rating ? 'fill-[var(--brand)] text-[var(--brand)]' : 'text-[var(--line-strong)] hover:text-[var(--brand)]')} />
          </label>)}
        </div>
        <span className="text-sm text-[var(--ink-700)]" aria-live="polite">{rating ? ratingLabel(rating) : ''}</span>
      </div>
      {missingRating && <p id="review-rating-missing" role="alert" className="mt-1 text-xs text-[var(--danger)]">Choisissez une note de 1 à 5.</p>}
    </fieldset>

    <fieldset className="mt-4">
      <legend className="text-sm font-semibold text-[var(--ink-950)]">Points forts <span className="font-normal text-[var(--ink-500)]">(facultatif)</span></legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {REVIEW_TAGS.map(tag => {
          const on = tags.includes(tag)
          return <button key={tag} type="button" aria-pressed={on} onClick={() => setTags(current => on ? current.filter(item => item !== tag) : [...current, tag])}
            className={cn('min-h-9 rounded-full border px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-dark)]',
              on ? 'border-[var(--ink-950)] bg-[var(--ink-950)] text-white' : 'border-[var(--line-strong)] bg-white text-[var(--ink-700)] hover:border-[var(--brand)]')}>
            {tag}
          </button>
        })}
      </div>
    </fieldset>

    <label className="mt-4 block">
      <span className="text-sm font-semibold text-[var(--ink-950)]">Commentaire <span className="font-normal text-[var(--ink-500)]">(facultatif)</span></span>
      <textarea value={comment} maxLength={REVIEW_COMMENT_MAX} rows={3} onChange={event => setComment(event.target.value)}
        placeholder="Ce qui vous a plu, ce qui pourrait être mieux"
        className="mt-2 block w-full resize-y rounded-[var(--radius-md)] border-[1.5px] border-[var(--line-strong)] bg-[var(--bg-app)] px-3 py-2.5 text-sm focus:border-[var(--brand-dark)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-glow)]" />
      <span className="mt-1 block text-end text-xs tabular-nums text-[var(--ink-500)]">{comment.length} / {REVIEW_COMMENT_MAX}</span>
    </label>

    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-700)]">Votre avis est public, avec votre nom et votre photo de profil.</p>
    <div className="mt-4 flex flex-wrap gap-2">
      <Button type="submit" loading={busy}>{initial ? 'Enregistrer' : 'Publier mon avis'}</Button>
      {onCancel && <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>Annuler</Button>}
    </div>
  </form>
}

/** Reviews of a finished outing, and the form for members who attended. */
export function OutingReviews({ event, registration, now }: { event: Event; registration: EventParticipant | null; now: number }) {
  const { user, profile } = useAuth()
  const [reviews, setReviews] = useState<Review[] | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    getEventReviews(event.id).then(list => { if (active) setReviews(list) }, () => { if (active) setLoadFailed(true) })
    return () => { active = false }
  }, [event.id])

  // Arriving from a review request opens the section.
  useEffect(() => {
    if (reviews && window.location.hash === '#avis') document.getElementById('avis')?.scrollIntoView({ block: 'start' })
  }, [reviews])

  if (loadFailed || !reviews) return null
  const mine = user ? reviews.find(review => review.reviewer_id === user.id) : undefined
  const eligible = !!user && canReviewOuting({ endDate: event.end_date, now, status: registration?.status, isOrganizer: user.id === event.organizer_id })
  const showForm = eligible && (!mine || editing)
  if (!reviews.length && !eligible) return null
  const { average, count } = reviewSummary(reviews.map(review => review.rating))

  const submit = async (values: { rating: number; comment: string; tags: string[] }) => {
    if (!user) return
    setBusy(true)
    try {
      const saved = await saveReview({ id: mine?.id, eventId: event.id, reviewerId: user.id, organizerId: event.organizer_id, ...values })
      const reviewer = mine?.reviewer ?? (profile ? { user_id: user.id, full_name: profile.full_name, avatar_url: profile.avatar_url } as PublicProfile : undefined)
      const withReviewer = { ...saved, reviewer }
      setReviews(current => mine ? (current ?? []).map(review => review.id === mine.id ? { ...review, ...withReviewer } : review) : [withReviewer, ...(current ?? [])])
      setEditing(false)
      toast.success(mine ? 'Avis modifié' : 'Merci, votre avis est publié')
    } catch (error) {
      toast.error(errorMessage(error, 'Impossible d’enregistrer votre avis. Réessayez.'))
    } finally { setBusy(false) }
  }

  const remove = async () => {
    if (!user || !mine || !window.confirm('Supprimer votre avis ?')) return
    setBusy(true)
    try {
      await deleteReview(mine.id, user.id)
      setReviews(current => (current ?? []).filter(review => review.id !== mine.id))
      toast.success('Avis supprimé')
    } catch (error) {
      toast.error(errorMessage(error, 'Impossible de supprimer votre avis.'))
    } finally { setBusy(false) }
  }

  return <section id="avis" aria-labelledby="avis-title" className="scroll-mt-24 border-t border-[var(--line)] pt-6">
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <h2 id="avis-title" className="font-display text-2xl text-[var(--ink-950)]">Avis des participants</h2>
      {count > 0 && <p className="flex items-center gap-2 text-sm text-[var(--ink-700)]">
        <span className="font-display text-2xl leading-none tabular-nums text-[var(--ink-950)]">{average.toLocaleString('fr-FR', { minimumFractionDigits: 1 })}</span>
        <Stars rating={average} />
        <span>{reviewCountLabel(count)}</span>
      </p>}
    </div>
    {showForm && !mine && <p className="mb-3 text-sm text-[var(--ink-700)]">Vous avez participé à cette sortie. Votre note aide les autres membres à choisir.</p>}
    {showForm && <ReviewForm key={mine?.id ?? 'new'} initial={mine} busy={busy} onSubmit={submit} onCancel={mine ? () => setEditing(false) : undefined} />}
    {count > 0 && <ul className="divide-y divide-[var(--line)]">
      {reviews.map(review => <ReviewItem key={review.id} review={review} mine={review.id === mine?.id}
        actions={review.id === mine?.id && eligible && !editing ? <div className="mt-2 flex gap-3 text-xs font-semibold">
          <button type="button" className="text-[var(--brand-dark)] hover:underline" onClick={() => setEditing(true)}>Modifier</button>
          <button type="button" className="text-[var(--ink-700)] hover:text-[var(--danger)]" disabled={busy} onClick={remove}>Supprimer</button>
        </div> : undefined} />)}
    </ul>}
  </section>
}

/** Latest reviews on an organizer's public profile. */
export function OrganizerReviews({ organizerId, empty }: { organizerId: string; empty?: React.ReactNode }) {
  const [reviews, setReviews] = useState<Review[]>([])
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    let active = true
    getOrganizerReviews(organizerId).then(list => { if (active) { setReviews(list); setLoaded(true) } }, () => { if (active) setLoaded(true) })
    return () => { active = false }
  }, [organizerId])
  // The dashboard passes an empty state; the public profile shows nothing until there are reviews.
  if (!reviews.length) return loaded ? empty ?? null : null
  return <section aria-labelledby="organizer-reviews-title" className="mb-6 rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-5 sm:p-6">
    <h2 id="organizer-reviews-title" className="font-display text-xl text-[var(--ink-950)]">Derniers avis</h2>
    <ul className="mt-2 divide-y divide-[var(--line)]">
      {reviews.map(review => <ReviewItem key={review.id} review={review} showEvent />)}
    </ul>
  </section>
}
