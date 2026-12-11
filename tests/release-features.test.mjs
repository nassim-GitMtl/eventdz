import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseTicket, isAllowedPushEndpoint, monitoringPage } from '../src/lib/release-features.ts'

test('ticket codes are event-bound and never interpreted as navigation URLs',()=>{
  const event='43892c3b-d61b-4cb2-b443-9d014b3f46e9',token='43892c3b-d61b-4cb2-b443-9d014b3f46e8'
  assert.equal(parseTicket(`eventdz:ticket:${event}:${token}`,event),token)
  assert.equal(parseTicket(token,event),token)
  assert.throws(()=>parseTicket(`eventdz:ticket:${token}:${token}`,event))
  assert.throws(()=>parseTicket('https://evil.example',event))
})
test('push destinations reject SSRF targets and spoofed provider hostnames',()=>{
  assert.equal(isAllowedPushEndpoint('https://fcm.googleapis.com/fcm/send/token'),true)
  assert.equal(isAllowedPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/token'),true)
  for(const endpoint of ['http://fcm.googleapis.com/x','https://fcm.googleapis.com.evil.example/x','https://fcm.googleapis.com@127.0.0.1/x','https://127.0.0.1/x','https://web.push.apple.com:8443/x']) assert.equal(isAllowedPushEndpoint(endpoint),false)
})
test('monitoring strips identifiers, query strings and private paths',()=>{
  assert.equal(monitoringPage('/events/secret-id/payment?token=private'),'/events/[id]')
  assert.equal(monitoringPage('/messages?chat=private'),'/messages')
  assert.equal(monitoringPage('/profile/email@example.com'),'/profile')
  assert.equal(monitoringPage('/auth/recovery?code=secret'),'/auth')
  assert.equal(monitoringPage('/unknown/secret'),'/other')
})

test('push scheduler resumes paused jobs and reads only the dedicated token from Vault', () => {
  const sql = readFileSync(new URL('../supabase/jobs/push-delivery.sql', import.meta.url), 'utf8')
  assert.match(sql, /cron\.alter_job\(jobid, active := true\)/)
  assert.match(sql, /vault\.decrypted_secrets/)
  assert.match(sql, /name = 'eventdz_worker_secret'/)
  assert.doesNotMatch(sql, /SUPABASE_SERVICE_ROLE_KEY|VAPID_PRIVATE_KEY/)
  const pause = readFileSync(new URL('../supabase/jobs/harden-push-transport.sql', import.meta.url), 'utf8')
  assert.match(pause, /cron\.alter_job\(jobid, active := false\)/)
  assert.doesNotMatch(pause, /UPDATE cron\.job/)
})
