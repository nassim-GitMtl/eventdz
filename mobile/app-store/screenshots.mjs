// App Store 6.9" screenshots (1320x2868) of the live site as the iPhone app shows it.
// Usage: node appstore-shots.mjs <outDir> [name=/path ...]
// Needs the Playwright copy below and CHROME=<path to chrome-headless-shell>. Example:
//   CHROME=~/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell \
//   node mobile/app-store/screenshots.mjs mobile/app-store 1-accueil=/ 2-explorer=/explore 3-sortie=/events/<id>
import { chromium } from '/Users/nams/Documents/Delivery App/node_modules/playwright-core/index.mjs'
const [outDir, ...args] = process.argv.slice(2)
// App Store Connect's required slot is the 6.3" iPhone: 402×874 points, 1206×2622 pixels.
// SCREEN_SIZE=440x956 renders the optional 6.9" size (1320×2868).
const [width, height] = (process.env.SCREEN_SIZE || '402x874').split('x').map(Number)
const pages = (args.length ? args : ['1-accueil=/', '2-explorer=/explore', '3-organiser=/organizer-access']).map(a => a.split('='))
const browser = await chromium.launch({ executablePath: process.env.CHROME })
const ctx = await browser.newContext({
  viewport: { width, height }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'fr-FR',
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 EventDZMobile/1.0',
})
const page = await ctx.newPage()
for (const [name, path] of pages) {
  await page.goto('https://eventdz.amplify.app' + path, { waitUntil: 'networkidle' }).catch(() => {})
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `${outDir}/${name}.jpg`, type: 'jpeg', quality: 90 })
  console.log('saved', name, path)
}
await browser.close()
