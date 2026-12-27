import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, createVerify } from 'node:crypto'
import { apnsJwt, apnsPayload, apnsConfigFromEnv } from '../src/lib/apns.ts'

test('the provider token is a valid ES256 JWT for the team and key', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const key = privateKey.export({ format: 'pem', type: 'pkcs8' }).toString()
  const jwt = apnsJwt({ key, keyId: 'ABC123DEFG', teamId: 'TEAM123456' }, 1_800_000_000)
  const [header, claims, signature] = jwt.split('.')
  assert.deepEqual(JSON.parse(Buffer.from(header, 'base64url')), { alg: 'ES256', kid: 'ABC123DEFG' })
  assert.deepEqual(JSON.parse(Buffer.from(claims, 'base64url')), { iss: 'TEAM123456', iat: 1_800_000_000 })
  const valid = createVerify('SHA256').update(`${header}.${claims}`).verify({ key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url'))
  assert.equal(valid, true)
})

test('lock-screen text keeps messages private and flags urgent news', () => {
  const chat = apnsPayload({ id: 'n1', type: 'new_message', title: 'Nouveau message', body: 'Alice : mon numéro est…' }, '/messages?chat=1')
  assert.equal(chat.aps.alert.body, 'Ouvrez EventDZ pour le lire.')
  assert.equal(chat.url, '/messages?chat=1')
  const urgent = apnsPayload({ id: 'n2', type: 'urgent_announcement', title: 'Urgent · Nouveau lieu', body: 'Parking du port' }, '/events/x')
  assert.equal(urgent.aps['interruption-level'], 'time-sensitive')
  assert.equal(urgent.aps.alert.title, 'Urgent · Nouveau lieu')
})

test('the sender is off until the Apple key is configured', () => {
  assert.equal(apnsConfigFromEnv({}), null)
  const config = apnsConfigFromEnv({ APNS_KEY: '-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----', APNS_KEY_ID: 'K', APNS_TEAM_ID: 'T' })
  assert.equal(config.key, '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----')
  assert.equal(config.bundleId, 'com.eventdz.mobile')
})
