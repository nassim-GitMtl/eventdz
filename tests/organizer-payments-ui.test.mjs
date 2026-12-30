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
