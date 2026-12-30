import test from 'node:test'
import assert from 'node:assert/strict'
import {
  paymentBalance, formatDA, balanceLine, parseAmount, RECORD_METHODS, METHOD_LABELS,
  defaultMethod, inMoneyScope, reminderText, paymentErrorMessage,
} from '../src/lib/payment-balance.ts'

test('balance for a paid outing with a supplement and a partial payment', () => {
  const b = paymentBalance({ pricing_type: 'paid', price: 12000, deposit_amount: null }, 5000, 2000)
  assert.deepEqual(b, { required: 12000, priceTotal: 14000, paid: 5000, rest: 9000, state: 'partial' })
})

test('deposit outing: covered once the deposit is paid, rest still owed', () => {
  const b = paymentBalance({ pricing_type: 'deposit', price: 12000, deposit_amount: 4000 }, 4000, 0)
  assert.equal(b.state, 'covered')
  assert.equal(b.rest, 8000)
  assert.equal(b.required, 4000)
})

test('free outing and overpayment', () => {
  assert.equal(paymentBalance({ pricing_type: 'free', price: 0, deposit_amount: null }, null, 0).state, 'free')
  assert.equal(paymentBalance({ pricing_type: 'paid', price: 100, deposit_amount: null }, 150, 0).rest, 0)
  assert.equal(paymentBalance({ pricing_type: 'paid', price: 100, deposit_amount: null }, null, 0).state, 'unpaid')
})

test('formatDA and balanceLine', () => {
  assert.equal(formatDA(14000), '14\u202f000 DA')
  assert.equal(balanceLine(paymentBalance({ pricing_type: 'paid', price: 12000, deposit_amount: null }, 5000, 2000)), 'Payé 5\u202f000 DA sur 14\u202f000 DA · reste 9\u202f000 DA')
  assert.equal(balanceLine(paymentBalance({ pricing_type: 'paid', price: 12000, deposit_amount: null }, 12000, 0)), 'Payé')
  assert.equal(balanceLine(paymentBalance({ pricing_type: 'paid', price: 12000, deposit_amount: null }, 0, 0)), 'À payer 12\u202f000 DA')
})

test('parseAmount keeps digits and refuses nonsense', () => {
  assert.equal(parseAmount('5 000'), 5000)
  assert.equal(parseAmount('5\u202f000 DA'), 5000)
  assert.equal(parseAmount('2500,5'), 2500)
  assert.equal(parseAmount(''), null)
  assert.equal(parseAmount('abc'), null)
  assert.equal(parseAmount('0'), null)
})

test('default method and labels', () => {
  assert.equal(defaultMethod(['free']), 'cash')
  assert.equal(defaultMethod(['stripe', 'ccp', 'cash']), 'ccp')
  assert.deepEqual(RECORD_METHODS.map(m => METHOD_LABELS[m]), ['Espèces', 'BaridiMob', 'CCP', 'Virement'])
})

test('money scope: live and recently ended outings only', () => {
  const now = Date.parse('2026-12-30T12:00:00Z')
  assert.ok(inMoneyScope({ status: 'published', end_date: '2027-01-02T00:00:00Z' }, now))
  assert.ok(inMoneyScope({ status: 'completed', end_date: '2026-12-10T00:00:00Z' }, now))
  assert.ok(!inMoneyScope({ status: 'completed', end_date: '2026-11-20T00:00:00Z' }, now))
  assert.ok(!inMoneyScope({ status: 'draft', end_date: '2027-01-02T00:00:00Z' }, now))
  assert.ok(!inMoneyScope({ status: 'cancelled', end_date: '2027-01-02T00:00:00Z' }, now))
})

test('reminder text, with and without instructions', () => {
  const base = { firstName: 'Amine', title: 'Bivouac au Tassili', dateLabel: 'Sam. 11 janv.', rest: 9000 }
  assert.equal(reminderText({ ...base, instructions: null }), 'Bonjour Amine, petit rappel pour « Bivouac au Tassili » (Sam. 11 janv.) : il reste 9\u202f000 DA à régler. Merci !')
  assert.equal(reminderText({ ...base, instructions: ' BaridiMob 0021 ' }), 'Bonjour Amine, petit rappel pour « Bivouac au Tassili » (Sam. 11 janv.) : il reste 9\u202f000 DA à régler. BaridiMob 0021 Merci !')
})

test('database errors become French', () => {
  const cases = {
    'Reminder already sent recently': 'Déjà relancé il y a moins de 12 h',
    'Amount exceeds the rest': 'Le montant dépasse le reste à payer',
    'Free outing': 'Sortie gratuite : rien à encaisser',
    'Registration not accepted': 'Ce participant n’est pas accepté',
    'Extra already paid': 'Annulez d’abord un paiement : le membre a déjà payé plus que le nouveau total.',
    'Nothing left to pay': 'Rien à payer pour ce participant',
    'Outing closed for payments': 'Cette sortie est terminée depuis plus de 30 jours',
    'Only the organizer can manage payments': 'Seul l’organisateur peut gérer les paiements',
    'Invalid amount': 'Montant invalide',
    'Invalid label': 'Libellé invalide (1 à 80 caractères)',
    'Payment already cancelled': 'Ce paiement est déjà annulé',
    'Invalid payment method': 'Moyen de paiement invalide',
    'Payment not found': 'Paiement introuvable',
    'Extra not found': 'Supplément introuvable',
  }
  for (const [message, french] of Object.entries(cases)) assert.equal(paymentErrorMessage({ message }), french)
  assert.equal(paymentErrorMessage(new Error('boom')), 'Une erreur est survenue. Réessayez.')
  assert.equal(paymentErrorMessage(null), 'Une erreur est survenue. Réessayez.')
})
