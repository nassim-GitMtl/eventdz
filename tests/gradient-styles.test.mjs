import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('brand actions are solid orange with dark text', async () => {
  for (const file of [
    'components/layout/LandingHero.tsx',
    'app/(auth)/login/page.tsx', 'app/(auth)/register/page.tsx',
  ]) {
    const source = await readFile(new URL(`../src/${file}`, import.meta.url), 'utf8')
    assert.ok(!source.includes('--brand-gradient'), file)
    assert.ok(source.includes('bg-[var(--brand)]'), file)
    assert.ok(source.includes('text-[var(--brand-ink)]'), file)
  }
  const hero = await readFile(new URL('../src/components/layout/LandingHero.tsx', import.meta.url), 'utf8')
  assert.match(hero, /aria-label=\{t\('explore'\)\}/)
})
