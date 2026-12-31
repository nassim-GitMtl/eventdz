import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { offerLines } from '../src/lib/billing.ts'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
const empty = { used: 0, included: 0, extra: 0 }

test('a Pro organizer sees the plan, its end date, what is left and featured outings', () => {
  const lines = offerLines({ ...empty, plan: 'pro', expires: '2027-01-30T10:00:00Z', included: 1, active: { e1: '2027-01-08T12:00:00Z' } }, { e1: 'Sortie Taghit' })
  assert.deepEqual(lines, ['Pro · actif jusqu’au 30 janv. 2027', 'Mises à la une disponibles : 1', '« Sortie Taghit » à la une jusqu’au 8 janv. 2027'])
})

test('free, trial and agency plans read plainly', () => {
  assert.deepEqual(offerLines(empty, {}), ['Offre gratuite'])
  assert.deepEqual(offerLines({ ...empty, extra: 1 }, {}), ['Offre gratuite', 'Mises à la une disponibles : 1'])
  assert.equal(offerLines({ ...empty, plan: 'trial', expires: '2027-02-01T00:00:00Z', included: 2 }, {})[0], 'Essai Pro · jusqu’au 1 févr. 2027')
  assert.equal(offerLines({ ...empty, plan: 'agency', expires: '2027-02-01T00:00:00Z', included: 5 }, {})[0], 'Agence · active jusqu’au 1 févr. 2027')
})

test('the offer never shows a price or a way to buy (App Store and Google Play rules)', () => {
  for (const plan of [undefined, 'trial', 'pro', 'agency'])
    for (const line of offerLines({ ...empty, plan, expires: '2027-02-01T00:00:00Z', included: 2, extra: 1, active: { e: '2027-01-08T00:00:00Z' } }, {}))
      assert.doesNotMatch(line, /\bDA\b|DZD|prix|achet|payer|paiement|abonnez|site|web|https?:/i, line)
})

test('the card shows only inside the apps and has no link or button', async () => {
  const card = await read('src/components/dashboard/MyOfferCard.tsx')
  assert.match(card, /hidden in-app:block/)
  assert.match(card, /rpc\('billing', \{ action: 'read' \}\)/)
  assert.match(card, /Mon offre/)
  assert.doesNotMatch(card, /<Link|href=|<Button|<a |subscription|price|offers\./)
  const page = await read('src/app/(dashboard)/dashboard/page.tsx')
  assert.match(page, /<MyOfferCard events=\{events\} \/>/)
})
