// Rules for reviewing an outing. The database enforces the same ones
// (supabase/migrations/202612280001_outing_reviews.sql); these drive the screens.

export const REVIEW_WINDOW_DAYS = 30
export const REVIEW_COMMENT_MAX = 1000
export const REVIEW_TAGS = [
  'Bien organisé',
  'Ponctuel',
  'Conforme à l’annonce',
  'Bonne ambiance',
  'Encadrement rassurant',
  'Beaux paysages',
] as const

const ATTENDED = ['approved', 'paid', 'confirmed', 'checked_in']
const DAY = 24 * 60 * 60 * 1000

/** Whether a member may review this outing at `now` (ms). */
export function canReviewOuting({ endDate, now, status, isOrganizer }: {
  endDate: string
  now: number
  status?: string | null
  isOrganizer: boolean
}) {
  const end = Date.parse(endDate)
  if (isOrganizer || !status || !ATTENDED.includes(status) || Number.isNaN(end)) return false
  return end < now && now < end + REVIEW_WINDOW_DAYS * DAY
}

/** Average to one decimal, and how many reviews it comes from. */
export function reviewSummary(ratings: number[]) {
  const valid = ratings.filter(rating => Number.isInteger(rating) && rating >= 1 && rating <= 5)
  if (!valid.length) return { average: 0, count: 0 }
  const average = Math.round(valid.reduce((sum, rating) => sum + rating, 0) / valid.length * 10) / 10
  return { average, count: valid.length }
}

export function ratingLabel(rating: number) {
  return ['', 'Décevant', 'Moyen', 'Bien', 'Très bien', 'Excellent'][rating] ?? ''
}

export function reviewCountLabel(count: number) {
  return count === 1 ? '1 avis' : `${count} avis`
}
