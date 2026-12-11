import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'

async function sources(directory) {
  const result = []
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = new URL(entry.name + (entry.isDirectory() ? '/' : ''), directory)
    if (entry.isDirectory()) result.push(...await sources(path))
    else if (/\.tsx?$/.test(entry.name)) result.push([path, await readFile(path, 'utf8')])
  }
  return result
}

test('public copy does not reintroduce fabricated statistics, promises or contact channels', async () => {
  const unsupported = [
    /1 200\+|18 000\+|48 événements disponibles|value: '4\.8'/,
    /Transactions 100 % protégées|Remboursement garanti|confirmation instantanée/,
    /équipe disponible 7j\/7|répond sous 24 heures|répondrons sous 24h/,
    /support@event-dz\.com|urgence@event-dz\.com|privacy@event-dz\.com|\+213 555 000 000/,
    /même sans connexion|Les organisateurs vérifiés publient directement sans attente/,
  ]
  for (const [path, source] of await sources(new URL('../src/', import.meta.url))) {
    for (const pattern of unsupported) assert.doesNotMatch(source, pattern, path.pathname)
  }
  const contact = await readFile(new URL('../src/app/(pages)/contact/page.tsx', import.meta.url), 'utf8')
  assert.doesNotMatch(contact, /setTimeout|toast\.success|setSent/)
  assert.match(contact, /supportEmail/)
  assert.match(contact, /\/organizer-access/)
  const footer = await readFile(new URL('../src/components/layout/Footer.tsx', import.meta.url), 'utf8')
  assert.doesNotMatch(footer, /href: '#'|href="#"/)
  assert.match(footer, /isOrganizer \? '\/events\/create' : '\/organizer-access'/)
})
