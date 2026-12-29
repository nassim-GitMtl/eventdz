import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  normalizePhone, isProfileComplete, telLink, whatsappLink, normalizeSocialLink, profileGateAllows, PROFILE_NAME_FALLBACK,
} from '../src/lib/profile-contact.ts'

test('normalizePhone accepts the usual Algerian ways of writing a mobile', () => {
  for (const raw of ['0551234567', '0551 23 45 67', '+213551234567', '+213 551 23 45 67', '00213551234567', '(0551) 23-45.67'])
    assert.equal(normalizePhone(raw), '0551234567', raw)
  assert.equal(normalizePhone('0661234567'), '0661234567')
  assert.equal(normalizePhone('0771234567'), '0771234567')
  for (const bad of ['', '   ', '0451234567', '055123456', '05512345678', '+33612345678', 'abc', null, undefined])
    assert.equal(normalizePhone(bad), null, String(bad))
})

test('a fallback or blank name is not complete', () => {
  assert.equal(PROFILE_NAME_FALLBACK, 'Utilisateur')
  assert.equal(isProfileComplete({ full_name: 'Nadia B', phone: '0551234567' }), true)
  assert.equal(isProfileComplete({ full_name: 'Utilisateur', phone: '0551234567' }), false)
  assert.equal(isProfileComplete({ full_name: '   ', phone: '0551234567' }), false)
  assert.equal(isProfileComplete({ full_name: 'Nadia', phone: null }), false)
  assert.equal(isProfileComplete(null), false)
})

test('stored phones in older forms still count and still link', () => {
  assert.equal(isProfileComplete({ full_name: 'Nadia', phone: '+213551234567' }), true)
  assert.equal(whatsappLink('0551 23 45 67'), 'https://wa.me/213551234567')
  assert.equal(telLink('+213551234567'), 'tel:+213551234567')
  assert.equal(whatsappLink(null), null)
  assert.equal(telLink('12'), null)
})

test('normalizeSocialLink keeps only real Instagram and Facebook addresses', () => {
  assert.equal(normalizeSocialLink('instagram', ''), '')
  assert.equal(normalizeSocialLink('instagram', '  '), '')
  assert.equal(normalizeSocialLink('instagram', '@nams.dz'), 'https://www.instagram.com/nams.dz')
  assert.equal(normalizeSocialLink('instagram', 'nams_dz'), 'https://www.instagram.com/nams_dz')
  assert.equal(normalizeSocialLink('instagram', 'instagram.com/nams.dz/'), 'https://www.instagram.com/nams.dz')
  assert.equal(normalizeSocialLink('instagram', 'http://www.instagram.com/nams.dz?igsh=abc'), 'https://www.instagram.com/nams.dz')
  assert.equal(normalizeSocialLink('facebook', 'fb.com/nams.dz'), 'https://www.facebook.com/nams.dz')
  assert.equal(normalizeSocialLink('facebook', 'https://m.facebook.com/profile.php?id=100012345'), 'https://www.facebook.com/profile.php?id=100012345')
  assert.equal(normalizeSocialLink('facebook', 'nams.dz'), 'https://www.facebook.com/nams.dz')
  for (const bad of ['https://evil.com/instagram.com/x', 'https://instagram.com.evil.com/x', 'javascript:alert(1)', 'https://www.facebook.com/x', 'a b', 'x'.repeat(201)])
    assert.equal(normalizeSocialLink('instagram', bad), null, bad)
  assert.equal(normalizeSocialLink('facebook', 'https://www.instagram.com/x'), null)
})

test('profileGateAllows lets sign-in, setup and legal pages through', () => {
  for (const ok of ['/setup-profile', '/setup-profile?next=%2Fexplore', '/login', '/register', '/reset-password', '/auth/callback', '/auth/update-password', '/privacy', '/terms', '/contact', '/safety', '/offline'])
    assert.equal(profileGateAllows(ok), true, ok)
  for (const closed of ['/', '/explore', '/events/abc', '/dashboard', '/profile', '/messages', '/loginx', '/setup-profiles'])
    assert.equal(profileGateAllows(closed), false, closed)
})
