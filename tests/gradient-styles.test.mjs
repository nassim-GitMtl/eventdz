import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { compile } from '@tailwindcss/node'

test('brand gradient compiles to a background image with a solid-color fallback', async () => {
  const compiler = await compile('@tailwind utilities;', {
    base: process.cwd(), onDependency() {},
  })
  const css = compiler.build(['bg-[image:var(--brand-gradient)]', 'bg-[var(--brand-dark)]'])
  assert.match(css, /background-image:\s*var\(--brand-gradient\)/)
  assert.match(css, /background-color:\s*var\(--brand-dark\)/)
  for (const file of [
    'components/layout/LandingHero.tsx', 'app/explore/page.tsx',
    'app/(auth)/login/page.tsx', 'app/(auth)/register/page.tsx',
  ]) {
    const source = await readFile(new URL(`../src/${file}`, import.meta.url), 'utf8')
    assert.ok(!source.includes('bg-[var(--brand-gradient)]'), file)
    assert.ok(source.includes('bg-[image:var(--brand-gradient)]'), file)
    assert.ok(source.includes('bg-[var(--brand-dark)]'), file)
  }
  const hero = await readFile(new URL('../src/components/layout/LandingHero.tsx', import.meta.url), 'utf8')
  assert.match(hero, /aria-label=\{t\('explore'\)\}/)
})
