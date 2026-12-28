import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { canReviewOuting, reviewSummary, ratingLabel, reviewCountLabel, REVIEW_TAGS } from '../src/lib/reviews.ts'

const end = '2026-12-20T18:00:00Z'
const at = iso => Date.parse(iso)

test('a member who attended can review from the end of the outing for 30 days', () => {
  const base = { endDate: end, status: 'approved', isOrganizer: false }
  assert.equal(canReviewOuting({ ...base, now: at('2026-12-20T17:59:00Z') }), false, 'not before it ends')
  assert.equal(canReviewOuting({ ...base, now: at('2026-12-21T10:00:00Z') }), true)
  assert.equal(canReviewOuting({ ...base, now: at('2027-01-19T17:00:00Z') }), true)
  assert.equal(canReviewOuting({ ...base, now: at('2027-01-19T19:00:00Z') }), false, 'window closed')
  for (const status of ['paid', 'confirmed', 'checked_in']) assert.equal(canReviewOuting({ ...base, status, now: at('2026-12-21T10:00:00Z') }), true, status)
  for (const status of ['pending', 'waitlisted', 'payment_pending', 'cancelled', 'rejected', 'no_show', null]) {
    assert.equal(canReviewOuting({ ...base, status, now: at('2026-12-21T10:00:00Z') }), false, String(status))
  }
  assert.equal(canReviewOuting({ ...base, isOrganizer: true, now: at('2026-12-21T10:00:00Z') }), false, 'organizers do not rate themselves')
})

test('the summary averages valid ratings to one decimal', () => {
  assert.deepEqual(reviewSummary([]), { average: 0, count: 0 })
  assert.deepEqual(reviewSummary([5, 4, 4]), { average: 4.3, count: 3 })
  assert.deepEqual(reviewSummary([5, 0, 6, 3.5]), { average: 5, count: 1 })
  assert.equal(ratingLabel(5), 'Excellent')
  assert.equal(ratingLabel(1), 'Décevant')
  assert.equal(reviewCountLabel(1), '1 avis')
  assert.equal(reviewCountLabel(12), '12 avis')
  assert.ok(REVIEW_TAGS.length <= 6, 'the database accepts at most 6 tags')
})

test('finished outings ask for a review and empty lists offer a next step', async () => {
  const read = path => readFile(new URL(`../src/${path}`, import.meta.url), 'utf8')
  const detail = await read('app/events/[id]/EventDetailClient.tsx')
  assert.match(detail, /hasEnded && <OutingReviews/)
  assert.match(detail, /canJoin \|\| \(needsPayment && !hasEnded\)/, 'no payment bar after the outing')
  assert.match(detail, /ended=\{hasEnded\}/, 'no cancel or ticket after the outing')
  const reviews = await read('components/events/OutingReviews.tsx')
  assert.match(reviews, /id="avis"/)
  assert.match(reviews, /type="radio"/, 'the rating is a keyboard-friendly radio group')
  const empty = await read('components/events/NoOutingsYet.tsx')
  assert.match(empty, /\/notifications\/settings#wilayas/)
  assert.match(empty, /getRecentPastEvents\(3\)/)
  assert.match(await read('app/notifications/settings/page.tsx'), /id="wilayas"/)
  for (const page of ['components/events/HomeDiscovery.tsx', 'app/explore/page.tsx']) assert.match(await read(page), /<NoOutingsYet/, page)
  const explore = await read('app/explore/page.tsx')
  assert.doesNotMatch(explore, />\s*Rechercher\s*</, 'results update as you type')
  assert.match(explore, /currentUrl !== '\/explore' && <button onClick=\{shareSearch\}/, 'nothing to share without a search')
})
