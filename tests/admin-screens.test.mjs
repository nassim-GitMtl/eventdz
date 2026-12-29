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
  assert.match(form, /scrollIntoView\(/, 'the reason form comes into view at the bottom of a long panel')
  assert.match(form, /textarea'\)\?\.focus\(/, 'and the reason box takes the focus')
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

test('scrolling rows bleed only as far as the phone gutter, and free outings show no deposit', async () => {
  // .page-shell leaves 0.75rem each side on phones: a wider bleed makes the page scroll sideways.
  const dir = new URL('../src/components/admin/', import.meta.url)
  const files = [PAGE, ...(await readdir(dir)).filter(name => name.endsWith('.tsx')).map(name => `src/components/admin/${name}`)]
  for (const file of files) assert.ok(!/(^|\s|")-mx-(4|6)\b/.test(await read(file)), `${file} bleeds past the phone gutter`)
  const panel = await read('src/components/admin/EventReviewPanel.tsx')
  assert.match(panel, /event\.pricing_type !== 'free' && \(event\.deposit_amount \?\? 0\) > 0/)
})

test('on phones, member actions wrap below the name instead of squeezing it', async () => {
  const page = await read(PAGE)
  assert.match(page, /<div className="min-w-0 flex-1 basis-48">/, 'the name keeps at least 12rem before the actions wrap')
  assert.match(page, /<div className="ms-auto flex flex-wrap items-center gap-1">\{actions\}<\/div>/)
})

test('admin sits in the shared shell: eight sections in order, counts, and links that survive a reload', async () => {
  const page = await read(PAGE)
  assert.match(page, /<AppShell/)
  assert.match(page, /items=\{tabs\}/)
  assert.match(page, /onSelect=\{key => openTab\(key as AdminTab\)\}/)
  assert.match(page, /headerExtra=\{[\s\S]*?Actualiser/)
  const labels = [...page.matchAll(/\{ key: '\w+', label: '([^']+)', icon: \w+/g)].map(match => match[1])
  assert.deepEqual(labels, ['À traiter', 'Sorties', 'Membres', 'Signalements', 'Organisateurs', 'Activité', 'Paramètres', 'Suivi technique'])
  assert.match(page, /label: 'À traiter', icon: Inbox, count: /)
  assert.match(page, /window\.history\.replaceState\(null, '', tab === 'queue' \? '\/admin'/)
  assert.ok(!/border-b-2/.test(page), 'the old underline tab row is gone')
})

test('admin screens are drawn with tokens', async () => {
  const dir = new URL('../src/components/admin/', import.meta.url)
  const files = [PAGE, ...(await readdir(dir)).filter(name => name.endsWith('.tsx')).map(name => `src/components/admin/${name}`)]
  const problems = []
  for (const file of files) {
    const text = await read(file)
    if (/app-frame|surface-card|surface-panel/.test(text)) problems.push(`${file}: framed box`)
    const raw = text.match(/(^|[\s"'`:])(?:bg|text|border|ring|fill)-(?:gray|orange|amber|slate|red|green|blue|yellow|emerald|rose|purple|teal)-\d{2,3}/g)
    if (raw) problems.push(`${file}: ${raw.join(' ').trim()}`)
  }
  assert.deepEqual(problems, [])
})
