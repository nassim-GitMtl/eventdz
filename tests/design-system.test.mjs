import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const source = path => readFile(new URL(`src/${path}`, root), 'utf8')
function luminance(hex) {
  const rgb = hex.match(/[\da-f]{2}/gi).map(value => parseInt(value, 16) / 255).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722
}
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05)
async function tokens() {
  const css = await source('app/globals.css')
  return name => {
    const match = css.match(new RegExp(`--${name}: (#[\\da-f]{6});`, 'i'))
    assert.ok(match, `--${name} is a hex token`)
    return match[1].toLowerCase()
  }
}
async function sourceFiles(dir = 'src', found = []) {
  for (const entry of await readdir(new URL(dir + '/', root), { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`
    if (entry.isDirectory()) await sourceFiles(path, found)
    else if (/\.(tsx|ts|css)$/.test(entry.name)) found.push(path)
  }
  return found
}
const read = path => readFile(new URL(path, root), 'utf8')

test('orange fills carry dark text at 4.5:1', async () => {
  const token = await tokens()
  assert.ok(contrast(token('brand'), token('brand-ink')) >= 4.5)
})

test('orange text and muted text read on the page and on cards', async () => {
  const token = await tokens()
  assert.ok(contrast(token('brand-dark'), token('bg-app')) >= 4.5)
  assert.ok(contrast(token('brand-dark'), '#ffffff') >= 4.5)
  assert.ok(contrast(token('ink-500'), token('bg-app')) >= 4.5)
  assert.ok(contrast(token('ink-700'), token('bg-muted')) >= 4.5)
})

test('forest surfaces carry light text', async () => {
  const token = await tokens()
  assert.ok(contrast(token('forest'), token('forest-ink')) >= 4.5)
  assert.ok(contrast(token('forest-2'), token('forest-ink')) >= 4.5)
})

test('token values match the Aventure spec', async () => {
  const token = await tokens()
  const spec = {
    'bg-app': '#f3f3ef', 'bg-panel': '#ffffff', 'bg-card': '#ffffff', 'bg-muted': '#e9e9e3',
    'ink-950': '#10201c', 'ink-800': '#26352f', 'ink-700': '#46524d', 'ink-500': '#5c6662',
    brand: '#ff6a2b', 'brand-ink': '#10201c', 'brand-dark': '#c2410c', 'brand-light': '#ffe3d6',
    forest: '#0f2f28', 'forest-2': '#1d4a40', 'forest-ink': '#e7efe9', accent: '#1d4a40',
    success: '#1f7a4c', 'success-soft': '#e3f3ea', warning: '#9a6408', 'warning-soft': '#fbf0d9', danger: '#b42318', 'danger-soft': '#fdecea',
  }
  for (const [name, value] of Object.entries(spec)) assert.equal(token(name), value, `--${name}`)
})

test('theme color is the forest in the layout and the manifest', async () => {
  assert.match(await source('app/layout.tsx'), /themeColor: '#0f2f28'/)
  const manifest = JSON.parse(await read('public/manifest.json'))
  assert.equal(manifest.theme_color, '#0f2f28')
})

test('the serif is gone and Bricolage Grotesque carries the interface', async () => {
  const layout = await source('app/layout.tsx')
  assert.doesNotMatch(layout, /Fraunces|Manrope/)
  assert.match(layout, /Bricolage_Grotesque/)
})

test('the page background is flat', async () => {
  const css = await source('app/globals.css')
  assert.doesNotMatch(css, /body::before/)
  assert.doesNotMatch(css, /linear-gradient\(180deg, #fbfaf7/)
})
