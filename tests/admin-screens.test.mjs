import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
const PAGE = 'src/app/(admin)/admin/page.tsx'

test('the admin page leads with À traiter, labels every tab and keeps no dead invite', async () => {
  const page = await read(PAGE)
  for (const label of ['À traiter', 'Sorties', 'Membres', 'Signalements', 'Organisateurs', 'Activité', 'Paramètres', 'Suivi technique']) {
    assert.ok(page.includes(`'${label}'`), `tab ${label}`)
  }
  assert.ok(!page.includes('hidden sm:inline'), 'tab labels stay visible on phones')
  assert.ok(!/Inviter|inviteOpen|invite_user/.test(page), 'no invite that sends nothing')
  assert.ok(!page.includes('statCards'), 'no colored stat tiles')
  assert.match(page, /'overview'[^\n]*'queue'/, 'old ?tab=overview links land on À traiter')
  assert.match(page, /roleLabel\(/, 'roles in French')
  for (const part of ['<AdminQueue', '<AdminEvents', '<AdminReports', '<AdminActivity']) assert.ok(page.includes(part), part)
})

test('outings change status only through the moderation function', async () => {
  const page = await read(PAGE)
  assert.ok(!/from\('events'\)[\s\S]{0,80}\.update\(/.test(page), 'the page never updates an outing directly')
  assert.ok(!/handleCancelEvent|handleRejectEvent|handleApproveEvent/.test(page))

  const dir = new URL('../src/components/admin/', import.meta.url)
  for (const name of await readdir(dir)) {
    if (!name.endsWith('.tsx') || name === 'ModerationForm.tsx') continue
    const source = await readFile(new URL(name, dir), 'utf8')
    assert.ok(!/reviewEvent\([^)]*'(cancel|reject)'/.test(source) && !/reviewEvent\([^)]*mode/.test(source), `${name} refuses or cancels only through the reason form`)
  }
  const form = await read('src/components/admin/ModerationForm.tsx')
  assert.match(form, /reviewEvent\(event\.id, mode, reason\.trim\(\)\)/)
  assert.match(form, /disabled=\{!reason\.trim\(\)\}/, 'no reason, no confirm')
})

test('no emoji anywhere in the admin screens', async () => {
  const dir = new URL('../src/components/admin/', import.meta.url)
  const files = [PAGE, ...(await readdir(dir)).filter(name => name.endsWith('.tsx')).map(name => `src/components/admin/${name}`)]
  for (const file of files) {
    const source = await read(file)
    const found = source.match(/\p{Extended_Pictographic}/gu)
    assert.equal(found, null, `${file}: ${found?.join(' ')}`)
  }
})
