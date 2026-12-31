import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const files = ['src/app/events/[id]/EventDetailClient.tsx', 'src/app/events/[id]/payment/page.tsx', 'src/components/forms/event/Step4Tickets.tsx', 'src/lib/i18n.ts']

test('cash is called Espèces, never cash on arrival', async () => {
  for (const file of files) {
    const text = await readFile(new URL(`../${file}`, import.meta.url), 'utf8')
    assert.ok(!/esp[eè]ces à l(’|'|\\')arriv/i.test(text), file)
    assert.ok(!/'Cash on arrival'|Paiement sur place/.test(text), file)
  }
})
