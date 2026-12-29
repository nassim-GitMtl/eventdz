import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = path => readFile(new URL(`../src/${path}`, import.meta.url), 'utf8')
function luminance(hex) {
  const rgb = hex.match(/[\da-f]{2}/gi).map(value => parseInt(value, 16) / 255).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722
}
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05)

test('shared brand actions and secondary text meet normal-text contrast targets', async () => {
  const css = await source('app/globals.css')
  const token = name => css.match(new RegExp(`--${name}: (#[\\da-f]{6});`, 'i'))[1]
  assert.ok(contrast(token('brand'), token('brand-ink')) >= 4.5)
  assert.ok(contrast(token('ink-500'), token('bg-app')) >= 4.5)
  assert.match(css, /prefers-reduced-motion: reduce/)
})

test('messaging controls retain keyboard labels and notification state has one shared subscription owner', async () => {
  const messages = await source('app/messages/page.tsx')
  const notifications = await source('app/notifications/page.tsx')
  const activity = await source('contexts/ActivityContext.tsx')
  assert.match(messages, /aria-label="Envoyer le message"/)
  assert.match(messages, /isComposing/)
  assert.match(messages, /sendingRef\.current/)
  assert.match(messages, /removeChannel\(channel\)/)
  assert.match(messages, /olderMessagesFilter\(messages\[0\]\)/)
  assert.match(notifications, /useActivity\(\)/)
  assert.doesNotMatch(notifications, /\.channel\(/)
  assert.match(activity, /removeChannel\(channel\)/)
  assert.match(activity, /clearInterval\(timer\)/)
  assert.match(await source('components/layout/TopNav.tsx'), /event.key === 'Escape'/)
})
