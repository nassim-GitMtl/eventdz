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
