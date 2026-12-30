import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { IN_APP_SCRIPT, IN_APP_VIEWPORT, isAppUserAgent } from '../src/lib/in-app.ts'

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EventDZMobile/1.0'
const ANDROID = 'Mozilla/5.0 (Linux; Android 16; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0 Mobile Safari/537.36 EventDZMobile/1.0 Android'
const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'

/** Runs the head script against a tiny page: returns the html classes and the viewport after each change. */
function runScript(userAgent) {
  const classes = new Set()
  const meta = { content: 'width=device-width, initial-scale=1, user-scalable=yes, interactive-widget=resizes-content' }
  let observer
  const document = { documentElement: { classList: { add: name => classes.add(name) } }, head: {}, querySelectorAll: () => [meta] }
  class MutationObserver { constructor(callback) { observer = callback } observe() {} }
  new Function('navigator', 'document', 'MutationObserver', IN_APP_SCRIPT)({ userAgent }, document, MutationObserver)
  return { classes, meta, rerender: () => observer?.([]) }
}

test('the iPhone and Android apps are recognised, browsers are not', () => {
  assert.equal(isAppUserAgent(IPHONE), true)
  assert.equal(isAppUserAgent(ANDROID), true)
  assert.equal(isAppUserAgent(SAFARI), false)
  assert.equal(isAppUserAgent(''), false)
})

test('inside the apps the page cannot be zoomed, and stays locked after Next re-renders the head', () => {
  assert.match(IN_APP_VIEWPORT, /maximum-scale=1/)
  assert.match(IN_APP_VIEWPORT, /user-scalable=no/)
  assert.match(IN_APP_VIEWPORT, /interactive-widget=resizes-content/, 'the keyboard still resizes the page')
  const app = runScript(IPHONE)
  assert.ok(app.classes.has('in-app'))
  assert.equal(app.meta.content, IN_APP_VIEWPORT)
  app.meta.content = 'width=device-width, initial-scale=1, user-scalable=yes'
  app.rerender()
  assert.equal(app.meta.content, IN_APP_VIEWPORT)
})

test('in a browser the page keeps zoom for people who need it', async () => {
  const web = runScript(SAFARI)
  assert.equal(web.classes.size, 0)
  assert.match(web.meta.content, /user-scalable=yes/)
  const layout = await read('src/app/layout.tsx')
  assert.match(layout, /userScalable: true/)
  assert.match(layout, /<script dangerouslySetInnerHTML=\{\{ __html: IN_APP_SCRIPT \}\} \/>/)
})

test('inside the apps, taps and long presses behave like an app', async () => {
  const css = await read('src/app/globals.css')
  assert.match(css, /@custom-variant in-app \(&:where\(\.in-app, \.in-app \*\)\);/)
  const rules = css.slice(css.indexOf('html.in-app'))
  assert.match(rules, /-webkit-tap-highlight-color: transparent/)
  assert.match(rules, /touch-action: manipulation/)
  assert.match(rules, /-webkit-touch-callout: none/)
  assert.match(rules, /user-select: none/)
})

test('the website footer stays out of the apps; their info pages move to the profile', async () => {
  assert.match(await read('src/components/layout/Footer.tsx'), /<footer className="[^"]*in-app:hidden/)
  const profile = await read('src/app/profile/page.tsx')
  const info = profile.match(/<nav aria-label="Informations"[\s\S]*?<\/nav>/)?.[0] ?? ''
  assert.match(info, /hidden[^"]*in-app:block/)
  for (const href of ['/safety', '/contact', '/privacy', '/terms']) assert.match(info, new RegExp(`href="${href}"`))
})

test('the app shells switch off browser zoom and link previews too', async () => {
  const ios = await read('mobile/ios/EventDZ/Web/EventDZWebView.swift')
  assert.match(ios, /webView\.allowsLinkPreview = false/)
  assert.match(ios, /UIColor\(red: 0\.871, green: 0\.196, blue: 0\.106, alpha: 1\)/, 'pull-to-refresh spinner in the brand red')
  const android = await read('mobile/android/app/src/main/java/com/eventdz/mobile/MainActivity.java')
  assert.match(android, /settings\.setSupportZoom\(false\);/)
  assert.match(android, /settings\.setBuiltInZoomControls\(false\);/)
})
