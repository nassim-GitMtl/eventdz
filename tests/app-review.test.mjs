import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

// What Apple's App Review checks in the iPhone app; each line names its guideline.
const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

test('4.8: no third-party sign-in inside the apps, so Sign in with Apple is not required', async () => {
  const login = await read('src/app/(auth)/login/page.tsx')
  assert.match(login, /<div className="in-app:hidden">\s*<div className="my-5 flex items-center gap-3">/)
})

test('5.1.1(v): members delete their account from their profile', async () => {
  assert.match(await read('src/components/profile/AccountSafety.tsx'), /Supprimer mon compte/)
  assert.match(await read('src/app/profile/page.tsx'), /AccountSafety/)
})

test('1.2: user content can be reported and members blocked, under terms with no tolerance for abuse', async () => {
  assert.match(await read('src/app/events/[id]/EventDetailClient.tsx'), /Signaler l’événement/)
  const safety = await read('src/components/messages/MemberSafetyModal.tsx')
  assert.match(safety, /Signaler ce message/)
  assert.match(safety, /Bloquer ce membre/)
  assert.match(await read('src/app/(pages)/terms/page.tsx'), /Aucun contenu abusif/)
})

test('3.1.1: plans are never sold or priced inside the apps', async () => {
  assert.match(await read('src/app/(dashboard)/dashboard/subscription/page.tsx'), /isAppUserAgent\(.*\)\) redirect\('\/dashboard'\)/)
  assert.match(await read('src/app/(dashboard)/dashboard/page.tsx'), /href="\/dashboard\/subscription" className="in-app:hidden/)
})
