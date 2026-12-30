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

test('red fills carry white text at 4.5:1', async () => {
  const token = await tokens()
  assert.equal(token('brand-ink'), '#ffffff')
  assert.ok(contrast(token('brand'), token('brand-ink')) >= 4.5)
  assert.ok(contrast(token('brand-hover'), token('brand-ink')) >= 4.5)
})

test('red text and muted text read on the page and on cards', async () => {
  const token = await tokens()
  assert.ok(contrast(token('brand-dark'), token('bg-app')) >= 4.5)
  assert.ok(contrast(token('brand-dark'), '#ffffff') >= 4.5)
  assert.ok(contrast(token('ink-500'), token('bg-app')) >= 4.5)
  assert.ok(contrast(token('ink-700'), token('bg-muted')) >= 4.5)
})

test('black surfaces carry light text', async () => {
  const token = await tokens()
  assert.ok(contrast(token('forest'), token('forest-ink')) >= 4.5)
  assert.ok(contrast(token('forest-2'), token('forest-ink')) >= 4.5)
})

test('token values match the ticket brand', async () => {
  const token = await tokens()
  const spec = {
    'bg-app': '#f5f5f3', 'bg-panel': '#ffffff', 'bg-card': '#ffffff', 'bg-muted': '#ebebe8',
    'ink-950': '#111111', 'ink-800': '#2b2b2b', 'ink-700': '#4a4a4a', 'ink-500': '#616161',
    brand: '#de321b', 'brand-hover': '#c42d17', 'brand-ink': '#ffffff', 'brand-dark': '#b3260f', 'brand-light': '#fde6e2',
    forest: '#000000', 'forest-2': '#1f1f1f', 'forest-ink': '#f2f2f2', accent: '#111111',
    success: '#1f7a4c', 'success-soft': '#e3f3ea', warning: '#9a6408', 'warning-soft': '#fbf0d9', danger: '#b42318', 'danger-soft': '#fdecea',
  }
  for (const [name, value] of Object.entries(spec)) assert.equal(token(name), value, `--${name}`)
})

test('theme color is black in the layout and the manifest', async () => {
  assert.match(await source('app/layout.tsx'), /themeColor: '#000000'/)
  const manifest = JSON.parse(await read('public/manifest.json'))
  assert.equal(manifest.theme_color, '#000000')
  assert.equal(manifest.background_color, '#f5f5f3')
})

test('Outfit carries the interface and sets titles at 900', async () => {
  const layout = await source('app/layout.tsx')
  assert.doesNotMatch(layout, /Fraunces|Manrope|Bricolage/)
  assert.match(layout, /Outfit\(/)
  const css = await source('app/globals.css')
  for (const rule of ['.font-display', '.section-title', '.section-title-lg']) {
    const body = css.match(new RegExp(`\\n  ${rule.replace('.', '\\.')} \\{([^}]*)\\}`))?.[1] ?? ''
    assert.match(body, /font-weight: 900;/, rule)
  }
})

test('the page background is flat', async () => {
  const css = await source('app/globals.css')
  assert.doesNotMatch(css, /body::before/)
  assert.doesNotMatch(css, /linear-gradient\(180deg, #fbfaf7/)
})

const classStrings = text => [...text.matchAll(/(['"`])((?:(?!\1)[^\n])*)\1/g)].map(match => match[2])

test('primary buttons are red pills with white text, secondary buttons are black', async () => {
  const button = await source('components/ui/Button.tsx')
  assert.match(button, /primary: '[^']*bg-\[var\(--brand\)\][^']*text-\[var\(--brand-ink\)\]/)
  assert.match(button, /secondary: '[^']*bg-\[var\(--forest\)\][^']*text-\[var\(--forest-ink\)\]/)
  assert.match(button.match(/const base = '([^']*)'/)[1], /rounded-full/)
})

test('red fills take their text color from the brand-ink token', async () => {
  const offenders = []
  for (const file of (await sourceFiles()).filter(path => path.endsWith('.tsx'))) {
    for (const value of classStrings(await read(file))) {
      if (/(^|\s)bg-\[var\(--brand\)\]/.test(value) && /(^|\s)text-white\b/.test(value)) offenders.push(file)
    }
  }
  assert.deepEqual([...new Set(offenders)], [])
})

test('badges are borderless soft fills', async () => {
  const badge = await source('components/ui/Badge.tsx')
  const variants = badge.match(/const variants = \{([\s\S]*?)\n {2}\}/)[1]
  assert.doesNotMatch(variants, /\bborder\b/)
  for (const tone of ['success-soft', 'warning-soft', 'danger-soft']) assert.match(variants, new RegExp(`var\\(--${tone}\\)`))
})

test('building blocks use status tokens, not red and brown literals', async () => {
  for (const file of ['Input', 'Modal', 'Avatar', 'EmptyState', 'Skeleton', 'Button', 'Badge']) {
    const text = await source(`components/ui/${file}.tsx`)
    assert.doesNotMatch(text, /#bf442d|#b33f30|#932e23|#17665f|#155f58|#eee6dc|rgba\((191|200|117|28|49|169|184), ?\d+/i, file)
  }
})

const physicalSides = /(^|[\s"'`])(-?(left|right|ml|mr|pl|pr)-[\w[\]./-]+|text-left|text-right)/

test('one logo across the bar and the footer', async () => {
  const logo = await source('components/layout/Logo.tsx')
  assert.match(logo, /export function Logo\(\{ tone = 'dark', className \}/)
  for (const file of ['components/layout/TopNav.tsx', 'components/layout/Footer.tsx']) {
    const text = await source(file)
    assert.match(text, /<Logo /, file)
    assert.doesNotMatch(text, />Event<span/, file)
  }
})

test('the footer is black', async () => {
  const footer = await source('components/layout/Footer.tsx')
  assert.match(footer, /bg-\[var\(--forest\)\]/)
  assert.doesNotMatch(footer, /#a89882|#f3ebe0|#e2d5c0|#e0ad8b|#e88c52/)
})

test('chrome mirrors in Arabic', async () => {
  for (const file of ['Logo', 'TopNav', 'BottomNav', 'Footer']) {
    assert.doesNotMatch(await source(`components/layout/${file}.tsx`), physicalSides, file)
  }
})

test('no leftover warm browns or loose status colors', async () => {
  const warm = /rgba\((117|125|140|150|104|120|69|200|216|22|33|23|27), ?(88|95|108|122|79|94|49|174|109|16|28|30|36), ?\d+|#(a89882|f7ede6|f3ebe0|e8dcc9|e8c4bd|b5ada4|8a5628|fbfaf7|fffdf9|eee6dc|e2d5c0|fbeeeb|f7d0b0|d8593f|1c8a79|14695d)\b/i
  const status = /#(bf442d|a43226|16a34a|17665f|b33f30|932e23)\b/i
  const offenders = []
  // Category colors in src/data are data, not styling: they never reach the screen.
  for (const file of (await sourceFiles()).filter(path => !path.startsWith('src/data/'))) {
    const text = await read(file)
    if (warm.test(text) || status.test(text)) offenders.push(file)
  }
  assert.deepEqual(offenders, [])
})

test('the home page is full bleed with the hero edge to edge', async () => {
  const page = await source('app/page.tsx')
  assert.doesNotMatch(page, /app-frame|app-page/)
  const hero = await source('components/layout/LandingHero.tsx')
  assert.match(hero, /lg:min-h-\[600px\]/)
  assert.doesNotMatch(hero, /<section[^>]*rounded-/)
  assert.doesNotMatch(hero, physicalSides)
})

test('the home bar sits clear over the hero until the page scrolls', async () => {
  const nav = await source('components/layout/TopNav.tsx')
  assert.match(nav, /pathname === '\/'/)
  assert.match(nav, /window\.scrollY < 24/)
  assert.match(nav, /passive: true/)
  assert.match(nav, /removeEventListener\('scroll'/)
  const main = await source('components/layout/AppMain.tsx')
  assert.match(main, /pathname === '\/'/)
})

test('outing cards put the text on the photo', async () => {
  const card = await source('components/events/EventCard.tsx')
  const overlay = card.slice(card.indexOf('export function EventCard('), card.indexOf('export function EventListCard('))
  assert.match(overlay, /aspect-\[3\/4\]/)
  assert.match(overlay, /bg-gradient-to-t from-black/)
  assert.match(overlay, /bg-\[var\(--brand\)\][^"]*text-\[var\(--brand-ink\)\]/)
  assert.match(overlay, /<h3 className="[^"]*line-clamp-2/, 'long titles stay on two lines')
  assert.match(overlay, /image \? <Image[\s\S]*?: <EventPoster/, 'outings without photos get the poster')
  assert.doesNotMatch(overlay, /image && <span[^>]*bg-gradient-to-t/, 'the scrim applies with or without a photo')
  assert.match(overlay, /ended \? [\s\S]*?formatPrice/, 'ended cards drop the price')
  assert.match(overlay, /t\('tripEnded'\)/)
  assert.match(overlay, /aria-pressed=\{!!isSaved\}/)
  assert.doesNotMatch(card, physicalSides)
  assert.match(await source('components/events/EventPoster.tsx'), /bg-\[var\(--forest\)\]/)
})

test('the outing page opens on the photo with the title over it', async () => {
  const detail = await source('app/events/[id]/EventDetailClient.tsx')
  const header = detail.match(/<header[\s\S]*?<\/header>/)?.[0] ?? ''
  assert.match(header, /bg-gradient-to-t from-black/)
  assert.match(header, /<h1 className="[^"]*text-white/)
  assert.match(header, /aria-label="Retour aux événements"/)
  assert.match(header, /aria-label=\{saved \? 'Retirer des favoris' : 'Ajouter aux favoris'\}/)
  assert.match(header, /aria-label="Signaler l’événement"/)
  assert.doesNotMatch(detail, /app-frame/)
  assert.doesNotMatch(header, physicalSides)
})

test('the outing facts are tiles: date, places and place', async () => {
  const detail = await source('app/events/[id]/EventDetailClient.tsx')
  const facts = detail.match(/<dl className="grid[\s\S]*?<\/dl>/)?.[0] ?? ''
  assert.match(facts, /formatDate\(event\.start_date/)
  assert.match(facts, /max_participants/)
  assert.match(facts, /wilayaCode/)
})

test('the phone booking bar is forest with the orange action', async () => {
  const detail = await source('app/events/[id]/EventDetailClient.tsx')
  assert.match(detail, /hide-with-keyboard fixed[^`]*bg-\[var\(--forest\)\]/)
})

test('explore leads with a big title and no framed box', async () => {
  const explore = await source('app/explore/page.tsx')
  assert.match(explore, /<h1 className="section-title-lg/)
  assert.doesNotMatch(explore, /app-frame/)
})

test('sign-in pages share the split screen with the coast photo', async () => {
  const shell = await source('components/layout/AuthShell.tsx')
  assert.match(shell, /export function AuthShell\(\{ children, wide \}/)
  assert.match(shell, /hidden[^"]*lg:block/)
  assert.match(shell, /hero-coastline/)
  assert.doesNotMatch(shell, physicalSides)
  for (const page of ['app/(auth)/login/page.tsx', 'app/(auth)/register/page.tsx', 'app/(auth)/reset-password/page.tsx', 'app/(auth)/setup-profile/page.tsx', 'app/auth/update-password/page.tsx']) {
    const text = await source(page)
    assert.match(text, /<AuthShell/, page)
    assert.doesNotMatch(text, /text-gradient|gray-\d00|orange-\d00/, page)
  }
})

test('old decorative utilities are gone', async () => {
  const old = ['glass', 'glass-dark', 'app-pane-soft', 'text-gradient-accent', 'text-gradient-white', 'border-gradient', 'btn-glow', 'animate-float', 'animate-pulse-ring']
  const css = await source('app/globals.css')
  assert.deepEqual(old.filter(name => new RegExp(`\\.${name}(?![\\w-])`).test(css)), [], 'globals.css still defines these')
  const users = []
  for (const file of await sourceFiles()) {
    if (file.endsWith('.css')) continue
    const text = await readFile(file, 'utf8')
    for (const name of old) if (new RegExp(`(^|[\\s"'\`])${name}(?![\\w-])`).test(text)) users.push(`${file.split('/src/')[1]}: ${name}`)
  }
  assert.deepEqual(users, [])
})

const clientPages = ['components/events/TicketScanner.tsx', 'app/(dashboard)/dashboard/check-in/page.tsx', 'app/profile/page.tsx', 'app/profile/[username]/PublicProfileClient.tsx', 'app/notifications/page.tsx', 'app/notifications/settings/page.tsx', 'app/messages/page.tsx', 'app/organizer-access/page.tsx', 'app/(pages)/contact/page.tsx', 'app/(pages)/privacy/page.tsx', 'app/(pages)/safety/page.tsx', 'app/(pages)/terms/page.tsx', 'app/offline/page.tsx', 'app/not-found.tsx', 'app/error.tsx', 'components/layout/PWAInstallBanner.tsx']

test('client pages are drawn with tokens, not the framed box or raw palette colors', async () => {
  const problems = []
  for (const page of clientPages) {
    const text = await source(page)
    if (/app-frame|surface-card/.test(text)) problems.push(`${page}: framed box`)
    const raw = text.match(/(^|[\s"'`:])(?:bg|text|border|fill|ring)-(?:gray|orange|amber|slate|red|green|blue|yellow)-\d{2,3}/g)
    if (raw) problems.push(`${page}: ${raw.join(' ').trim()}`)
    if (physicalSides.test(text)) problems.push(`${page}: physical side`)
  }
  assert.deepEqual(problems, [])
})

test('orange fills keep their dark text readable on hover', async () => {
  const offenders = []
  for (const file of (await sourceFiles()).filter(path => path.endsWith('.tsx'))) {
    for (const cls of classStrings(await read(file))) if (cls.includes('bg-[var(--brand)]') && cls.includes('hover:bg-[var(--brand-dark)]')) offenders.push(file)
  }
  assert.deepEqual(offenders, [])
})

test('dashboard shell has a forest sidebar and a scrolling pill row on phones', async () => {
  const shell = await source('components/layout/AppShell.tsx')
  assert.match(shell, /export function AppShell\(/)
  assert.match(shell, /export interface ShellItem/)
  assert.match(shell, /bg-\[var\(--forest\)\]/)
  assert.match(shell, /aria-current=/)
  assert.match(shell, /overflow-x-auto no-scrollbar/)
  assert.match(shell, /lg:ps-\[248px\]/)
  assert.doesNotMatch(shell, physicalSides)
  const nav = await source('components/layout/TopNav.tsx')
  assert.match(nav, /isShellRoute/)
  assert.match(nav, /lg:hidden/)
  const main = await source('components/layout/AppMain.tsx')
  assert.match(main, /isShellRoute/)
  assert.match(main, /lg:pt-0/)
})

test('organizer dashboard uses the shell', async () => {
  const pages = ['', '/outings', '/outings/[id]', '/payments', '/reviews', '/stats']
  for (const path of pages) {
    const page = await source(`app/(dashboard)/dashboard${path}/page.tsx`)
    assert.match(page, /<OrganizerShell/, path || '/')
    assert.doesNotMatch(page, /app-frame|surface-card|surface-panel/, path || '/')
    assert.doesNotMatch(page, physicalSides, path || '/')
  }
  const overview = await source('app/(dashboard)/dashboard/page.tsx')
  assert.doesNotMatch(overview, /activeTab/)
  const shell = await source('components/dashboard/OrganizerShell.tsx')
  assert.match(shell, /<AppShell/)
  assert.match(shell, /action=\{[\s\S]*?\/events\/create/)
  assert.doesNotMatch(shell, physicalSides)
  for (const file of ['OutingParticipants', 'PaymentSheet', 'PaymentRow', 'ProofReviewModal', 'RepeatOutingModal']) assert.doesNotMatch(await source(`components/dashboard/${file}.tsx`), physicalSides, file)
  assert.match(await source('app/(dashboard)/dashboard/outings/page.tsx'), /eventStatusLabel/)
  assert.match(await source('app/(dashboard)/dashboard/reviews/page.tsx'), /<OrganizerReviews organizerId=\{user\.id\} empty=/)
  const reviews = await source('components/events/OutingReviews.tsx')
  assert.match(reviews, /if \(!reviews\.length\) return loaded \? empty \?\? null : null/)
})

test('status chips use the status tokens', async () => {
  const utils = await source('lib/utils.ts')
  assert.doesNotMatch(utils, /(?:bg|text)-(?:gray|yellow|green|orange|red|blue)-\d{2,3}/)
})

test('outing wizard shows its progress in orange', async () => {
  const page = await source('app/events/create/page.tsx')
  assert.match(page, /role="progressbar"/)
  assert.match(page, /aria-valuenow=\{step \+ 1\}/)
  assert.match(page, /bg-\[var\(--brand\)\][^"]*"[^>]*style=\{\{ width:/)
  assert.doesNotMatch(page, /app-frame|bg-\[var\(--ink-950\)\] text-white/)
  for (const n of [1, 2, 3, 4, 5, 6]) {
    const files = { 1: 'Step1BasicInfo', 2: 'Step2DateTime', 3: 'Step3Location', 4: 'Step4Tickets', 5: 'Step5Safety', 6: 'Step6Publish' }
    const step = await source(`components/forms/event/${files[n]}.tsx`)
    assert.match(step, /<h2 className="section-title/, files[n])
  }
})

test('the whole outing card opens the outing, photo included', async () => {
  const card = await source('components/events/EventCard.tsx')
  // The title link stretches over its nearest positioned ancestor; that must be the article,
  // so the text block under the photo stays unpositioned.
  assert.match(card, /<article className=\{cn\('group relative isolate flex [^']*flex-col justify-end/)
  assert.doesNotMatch(card, /<div className="absolute inset-x-0 bottom-0/)
})
