import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

test('sign-up requires the phone', async () => {
  const register = await source('src/app/(auth)/register/page.tsx')
  assert.doesNotMatch(register, /facultatif/)
  assert.match(register, /normalizePhone\(/)
  assert.match(register, /if \(!normalizePhone\(formData\.phone\)\)/, 'a missing or invalid phone always blocks sign-up')
  assert.match(register, /data:\s*\{[^}]*phone:\s*normalizePhone\(formData\.phone\)/, 'the normalized phone goes to the account')
})

test('setup asks for name, phone and social links and goes back where the person was going', async () => {
  const setup = await source('src/app/(auth)/setup-profile/page.tsx')
  for (const needle of ['full_name:', 'instagram:', 'facebook:', 'normalizeSocialLink(', 'normalizePhone(', 'safeRedirectPath(', 'new URLSearchParams(window.location.search)', 'PROFILE_NAME_FALLBACK'])
    assert.ok(setup.includes(needle), needle)
  assert.match(setup, /const \{[^}]*\bprofile\b[^}]*\} = useAuth\(\)/, 'the form is prefilled from the loaded profile')
  assert.match(setup, /Votre nom est requis/)
  assert.match(setup, /Numéro algérien requis/)
})

test('the profile gate waits for the profile and lets setup through', async () => {
  const gate = await source('src/components/layout/ProfileGate.tsx')
  for (const needle of ['isProfileComplete(', 'profileGateAllows(', 'router.replace(', '/setup-profile?next='])
    assert.ok(gate.includes(needle), needle)
  assert.match(gate, /!loading && user && profile && !isProfileComplete\(profile\) && !profileGateAllows\(/)
  const layout = await source('src/app/layout.tsx')
  assert.match(layout, /<ProfileGate \/>/)
})

test('the profile page keeps a phone and saves social links', async () => {
  const profilePage = await source('src/app/profile/page.tsx')
  for (const needle of ['normalizePhone(', "normalizeSocialLink('instagram'", "normalizeSocialLink('facebook'", 'label="Instagram"', 'label="Facebook"', 'Visible seulement par les organisateurs de vos sorties'])
    assert.ok(profilePage.includes(needle), needle)
  const update = profilePage.slice(profilePage.indexOf(".from('profiles')\n        .update({"))
  assert.match(update.slice(0, 900), /instagram:/)
  assert.match(update.slice(0, 900), /facebook:/)
})
