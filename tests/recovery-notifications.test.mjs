import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { notificationLink } from '../src/lib/notification-link.ts'

test('notification links only target internal, validated destinations', () => {
  assert.equal(notificationLink({ event_id: '43892c3b-d61b-4cb2-b443-9d014b3f46e9' }), '/events/43892c3b-d61b-4cb2-b443-9d014b3f46e9')
  assert.equal(notificationLink({ event_id: 'https://evil.example' }), null)
  assert.equal(notificationLink({ chat_id: 'anything' }), null)
  assert.equal(notificationLink({ chat_id: '43892c3b-d61b-4cb2-b443-9d014b3f46e9' }), '/messages?chat=43892c3b-d61b-4cb2-b443-9d014b3f46e9')
  assert.equal(notificationLink(null), null)
})

test('password recovery has a dedicated allowlisted callback and a working update route', async () => {
  const source = path => readFile(new URL(path, import.meta.url), 'utf8')
  const reset = await source('../src/app/(auth)/reset-password/page.tsx')
  const callback = await source('../src/app/auth/recovery/route.ts')
  const update = await source('../src/app/auth/update-password/page.tsx')
  const config = JSON.parse(await source('../supabase/config.jsonc'))
  assert.ok(reset.includes('/auth/recovery'))
  assert.ok(callback.includes('exchangeCodeForSession(code)'))
  assert.ok(callback.includes('/auth/update-password'))
  assert.ok(update.includes('auth.updateUser({ password })'))
  assert.ok(config.auth.additional_redirect_urls.includes('https://eventdz-khaki.vercel.app/auth/recovery'))
  assert.equal(config.auth.email.enable_confirmations, false)
})

test('organizer registration alerts open the event in the dashboard', () => {
  const event = '43892c3b-d61b-4cb2-b443-9d014b3f46e9'
  assert.equal(notificationLink({ event_id: event, manage: true }), `/dashboard?event=${event}`)
  assert.equal(notificationLink({ event_id: event }), `/events/${event}`)
  assert.equal(notificationLink({ event_id: 'javascript:alert(1)', manage: true }), null)
})
