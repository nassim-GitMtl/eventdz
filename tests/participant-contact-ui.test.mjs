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

test("the organizer opens a participant's contact card", async () => {
  const dashboard = await source('src/components/dashboard/OutingParticipants.tsx')
  assert.match(dashboard, /import \{ ParticipantContactCard \} from '@\/components\/dashboard\/ParticipantContactCard'/)
  assert.match(dashboard, /<ParticipantContactCard participant=\{contactFor\}/)
  assert.match(dashboard, /<button[^>]*aria-label=\{`Voir la fiche de \$\{[^`]+\}`\}[^>]*onClick=\{\(\) => setContactFor\(p\)\}/)
})

test('the contact card offers call, WhatsApp, email and social links', async () => {
  const card = await source('src/components/dashboard/ParticipantContactCard.tsx')
  for (const needle of ['title="Fiche contact"', 'telLink(', 'whatsappLink(', 'mailto:', 'Appeler', 'WhatsApp', 'E-mail', 'Instagram', 'Facebook', 'Contact d’urgence', 'Message'])
    assert.ok(card.includes(needle), needle)
  const blankTargets = card.match(/target="_blank"[^>]*/g) ?? []
  assert.ok(blankTargets.length >= 3, 'WhatsApp, Instagram and Facebook open in a new tab')
  for (const tag of blankTargets) assert.match(tag, /rel="noopener noreferrer"/)
})

test('the contact card hides call buttons when there is no phone', async () => {
  const card = await source('src/components/dashboard/ParticipantContactCard.tsx')
  assert.match(card, /Pas de numéro/)
  assert.match(card, /\{call && \(/)
  assert.match(card, /\{whatsapp && \(/)
})

test('both apps send WhatsApp, Instagram and Facebook links to their own apps', async () => {
  const hosts = ['wa.me', 'api.whatsapp.com', 'instagram.com', 'www.instagram.com', 'facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.com', 'www.fb.com']
  const swift = await source('mobile/ios/EventDZ/Web/EventDZWebView.swift')
  const java = await source('mobile/android/app/src/main/java/com/eventdz/mobile/MainActivity.java')
  for (const host of hosts) {
    assert.ok(swift.includes(`"${host}"`), `iOS lists ${host}`)
    assert.ok(java.includes(`"${host}"`), `Android lists ${host}`)
  }
  assert.match(swift, /externalHosts\.contains\(/)
  assert.match(java, /EXTERNAL_HOSTS\.contains\(/)
})
