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
