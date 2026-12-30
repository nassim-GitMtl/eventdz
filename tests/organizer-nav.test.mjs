import test from 'node:test'
import assert from 'node:assert/strict'
import { ORGANIZER_TABS, ORGANIZER_SIDEBAR, activeHref, isShellRoute, bottomNavHidden } from '../src/lib/organizer-nav.ts'

test('active tab is the longest matching path', () => {
  const hrefs = ORGANIZER_TABS.map(t => t.href)
  assert.equal(activeHref('/dashboard', hrefs), '/dashboard')
  assert.equal(activeHref('/dashboard/outings/123', hrefs), '/dashboard/outings')
  assert.equal(activeHref('/dashboard/paymentsx', hrefs), '/dashboard')
  assert.equal(activeHref('/explore', hrefs), null)
})

test('organizer bar items in order', () => {
  assert.deepEqual(ORGANIZER_TABS.map(t => t.label), ['Tableau de bord', 'Sorties', 'Créer', 'Paiements', 'Messages'])
  assert.deepEqual(ORGANIZER_TABS.map(t => t.href), ['/dashboard', '/dashboard/outings', '/events/create', '/dashboard/payments', '/messages'])
  assert.deepEqual(ORGANIZER_SIDEBAR.map(t => t.label), ['Aperçu', 'Sorties', 'Paiements', 'Avis', 'Statistiques'])
})

test('shell routes and where the bar hides', () => {
  for (const p of ['/admin', '/dashboard', '/dashboard/outings', '/dashboard/outings/1', '/dashboard/payments']) assert.ok(isShellRoute(p), p)
  for (const p of ['/dashboard/check-in', '/', '/dashboardx', null]) assert.ok(!isShellRoute(p), String(p))
  for (const p of ['/login', '/admin', '/dashboard/check-in', '/setup-profile']) assert.ok(bottomNavHidden(p), p)
  for (const p of ['/', '/dashboard', '/dashboard/payments', '/messages']) assert.ok(!bottomNavHidden(p), p)
})

import { readFile } from 'node:fs/promises'
const source = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

test('organizers get their own bottom bar; members keep theirs', async () => {
  const bar = await source('src/components/layout/BottomNav.tsx')
  assert.match(bar, /import \{[^}]*ORGANIZER_TABS[^}]*\} from '@\/lib\/organizer-nav'/)
  assert.match(bar, /bottomNavHidden\(pathname\)/)
  assert.match(bar, /isOrganizer \? ORGANIZER_TABS/)
  assert.match(bar, /'\/organizer-access'/, 'members still see the way to become an organizer')
  assert.match(bar, /activeHref\(/)
  assert.doesNotMatch(bar, /'\/dashboard', '\/admin'\]\.some/, 'the dashboard no longer hides the bar')
})

test('shell pages are found by helper, and the account menu reaches Explorer', async () => {
  for (const file of ['src/components/layout/TopNav.tsx', 'src/components/layout/AppMain.tsx']) {
    const text = await source(file)
    assert.match(text, /isShellRoute\(pathname\)/, file)
    assert.doesNotMatch(text, /SHELL_ROUTES/, file)
  }
  const nav = await source('src/components/layout/TopNav.tsx')
  assert.match(nav, /href="\/explore" onClick=\{close\} className="account-link"><Compass className="h-4 w-4" \/>Explorer les sorties/)
  const shell = await source('src/components/layout/AppShell.tsx')
  assert.match(shell, /mobileTabs = true/)
  assert.match(shell, /item\.href \?/)
  const organizer = await source('src/components/dashboard/OrganizerShell.tsx')
  assert.match(organizer, /ORGANIZER_SIDEBAR/)
  assert.match(organizer, /mobileTabs=\{false\}/)
  assert.match(organizer, /Espace organisateur/)
  assert.match(organizer, /\/organizer-access/)
})
