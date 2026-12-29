import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('brand actions are solid orange with dark text', async () => {
  for (const file of ['app/(auth)/login/page.tsx', 'app/(auth)/register/page.tsx']) {
    const source = await readFile(new URL(`../src/${file}`, import.meta.url), 'utf8')
    assert.ok(!source.includes('--brand-gradient'), file)
  }
  const heroSource = await readFile(new URL('../src/components/layout/LandingHero.tsx', import.meta.url), 'utf8')
  assert.ok(!heroSource.includes('--brand-gradient'))
  assert.ok(heroSource.includes('bg-[var(--brand)]'))
  assert.ok(heroSource.includes('text-[var(--brand-ink)]'))
  const hero = await readFile(new URL('../src/components/layout/LandingHero.tsx', import.meta.url), 'utf8')
  assert.match(hero, /aria-label=\{t\('explore'\)\}/)
})
