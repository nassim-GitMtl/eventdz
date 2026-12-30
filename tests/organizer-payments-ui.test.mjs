import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

test('the proof link opens the proof, not the newest payment', async () => {
  const payments = await source('src/services/payments.ts')
  assert.match(payments, /from\('payments'\)[\s\S]{0,200}\.eq\('status', 'proof_uploaded'\)/)
})

test('organizer payment services call each database function and surface errors', async () => {
  const services = await source('src/services/organizer-payments.ts')
  for (const name of ['record_payment', 'correct_payment', 'void_payment', 'add_registration_extra', 'remove_registration_extra', 'send_payment_reminder', 'send_payment_reminders', 'get_organizer_registrations'])
    assert.match(services, new RegExp(`rpc\\('${name}'`), name)
  assert.ok((services.match(/if \(error\) throw error/g) ?? []).length >= 8)
  assert.match(services, /from\('registration_extras'\)/)
})

test('the payment sheet records, corrects, cancels, adds supplements and reminds', async () => {
  const sheet = await source('src/components/dashboard/PaymentSheet.tsx')
  for (const needle of ['recordPayment(', 'correctPayment(', 'voidPayment(', 'addRegistrationExtra(', 'removeRegistrationExtra(', 'sendPaymentReminder(',
    'getRegistrationLedger(', 'paymentErrorMessage(', 'reminderText(', 'whatsappLink(', 'rel="noopener noreferrer"', 'Le montant dépasse le reste à payer',
    'Ajouter un supplément', 'Encaisser', 'Enregistrer', 'Annuler ce paiement de', 'parseAmount(', 'defaultMethod(', 'inputMode="numeric"'])
    assert.ok(sheet.includes(needle), needle)
  assert.match(sheet, /export function PaymentSheet\(/)
  assert.match(sheet, /registration.event.pricing_type !== 'free'/, 'free outings never open the sheet')
})

test('each outing has its own page with payments on every card', async () => {
  const list = await source('src/components/dashboard/OutingParticipants.tsx')
  for (const needle of ['balanceLine(', 'sendPaymentReminders(', 'sendPaymentReminder(', 'Relancer les impayés', '<PaymentSheet', '<ProofReviewModal', 'Impayés', 'Payés', 'À accepter', 'Liste d’attente', 'Payé: ', 'Reste: '])
    assert.ok(list.includes(needle), needle)
  const page = await source('src/app/(dashboard)/dashboard/outings/[id]/page.tsx')
  assert.match(page, /Sortie introuvable/)
  assert.match(page, /<OrganizerShell/)
  assert.match(page, /useParams/)
  const detail = await source('src/app/events/[id]/EventDetailClient.tsx')
  assert.match(detail, /\/dashboard\/outings\/\$\{event\.id\}/)
  assert.doesNotMatch(detail, /\/dashboard\?event=/)
})

test('outings, reviews and stats have their own pages', async () => {
  const outings = await source('src/app/(dashboard)/dashboard/outings/page.tsx')
  for (const needle of ['À venir', 'Brouillons', 'Passées', '/dashboard/outings/${', '<RepeatOutingModal', 'à accepter', 'impayé${', 'inscrit${', "status: 'archived'"])
    assert.ok(outings.includes(needle), needle)
  const repeat = await source('src/components/dashboard/RepeatOutingModal.tsx')
  assert.match(repeat, /scheduleEventAgain\(/)
  const reviews = await source('src/app/(dashboard)/dashboard/reviews/page.tsx')
  assert.match(reviews, /<OrganizerReviews organizerId=\{user\.id\} empty=/)
  const stats = await source('src/app/(dashboard)/dashboard/stats/page.tsx')
  assert.match(stats, /Taux de remplissage/)
  for (const page of [outings, reviews, stats]) assert.match(page, /<OrganizerShell/)
})

test('the payments page shows who owes what across outings', async () => {
  const page = await source('src/app/(dashboard)/dashboard/payments/page.tsx')
  for (const needle of ['inMoneyScope(', 'Reste à encaisser', 'Encaissé', 'À vérifier', 'filtre', 'a-verifier', 'impayes', 'payes', '<RefundRequests', '<PaymentSheet', '<ProofReviewModal', 'Toutes', '<OrganizerShell'])
    assert.ok(page.includes(needle), needle)
  const row = await source('src/components/dashboard/PaymentRow.tsx')
  assert.match(row, /Relancé il y a/)
  assert.match(row, /balanceLine\(/)
})

test('the overview says what to do next', async () => {
  const page = await source('src/app/(dashboard)/dashboard/page.tsx')
  for (const needle of ['router.replace(`/dashboard/outings/', 'Rien à faire pour l’instant', 'Prochaine sortie', 'Scanner les billets', 'filtre=a-verifier', 'filtre=impayes', 'À faire', 'Reste à encaisser', 'inMoneyScope(', '/dashboard/reviews', '/dashboard/stats'])
    assert.ok(page.includes(needle), needle)
  assert.doesNotMatch(page, /Revenus estimés/)
})

test('the member payment page shows paid, rest and supplements', async () => {
  const page = await source('src/app/events/[id]/payment/page.tsx')
  for (const needle of ['paymentBalance(', 'registration_extras', 'Reste à régler sur place', 'Déjà payé'])
    assert.ok(page.includes(needle), needle)
})
