// Where organizers navigate. Icons are chosen in the components; this module has no imports.

export const ORGANIZER_TABS = [
  { href: '/dashboard', label: 'Tableau de bord' },
  { href: '/dashboard/outings', label: 'Sorties' },
  { href: '/events/create', label: 'Créer' },
  { href: '/dashboard/payments', label: 'Paiements' },
  { href: '/messages', label: 'Messages' },
] as const

export const ORGANIZER_SIDEBAR = [
  { key: 'overview', href: '/dashboard', label: 'Aperçu' },
  { key: 'outings', href: '/dashboard/outings', label: 'Sorties' },
  { key: 'payments', href: '/dashboard/payments', label: 'Paiements' },
  { key: 'reviews', href: '/dashboard/reviews', label: 'Avis' },
  { key: 'stats', href: '/dashboard/stats', label: 'Statistiques' },
] as const

const within = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`)

/** The longest href equal to the path or one of its parent folders. */
export function activeHref(pathname: string, hrefs: readonly string[]): string | null {
  return hrefs.filter(href => within(pathname, href)).sort((a, b) => b.length - a.length)[0] ?? null
}

/** Pages drawn inside AppShell (the top bar steps aside for the sidebar at lg+). */
export function isShellRoute(pathname: string | null): boolean {
  if (!pathname) return false
  if (within(pathname, '/dashboard/check-in')) return false
  return within(pathname, '/admin') || within(pathname, '/dashboard')
}

const BAR_HIDDEN = ['/login', '/register', '/reset-password', '/auth/update-password', '/setup-profile', '/admin', '/dashboard/check-in']

export function bottomNavHidden(pathname: string | null): boolean {
  return !!pathname && BAR_HIDDEN.some(path => within(pathname, path))
}
