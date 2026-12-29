// How members are reached: phone, WhatsApp and social links. No imports, so
// node tests can load this file directly.

/** The name the sign-up trigger stores when the account came without one. */
export const PROFILE_NAME_FALLBACK = 'Utilisateur'

/** An Algerian mobile in its stored form, 0[567]XXXXXXXX, or null. */
export function normalizePhone(input: string | null | undefined): string | null {
  if (typeof input !== 'string') return null
  let digits = input.replace(/[\s().-]/g, '')
  if (digits.startsWith('00213')) digits = '0' + digits.slice(5)
  else if (digits.startsWith('+213')) digits = '0' + digits.slice(4)
  return /^0[567]\d{8}$/.test(digits) ? digits : null
}

/** A profile is complete when it has a real name and a valid Algerian mobile. */
export function isProfileComplete(profile: { full_name?: string | null; phone?: string | null } | null | undefined): boolean {
  if (!profile) return false
  const name = profile.full_name?.trim() ?? ''
  return name !== '' && name !== PROFILE_NAME_FALLBACK && normalizePhone(profile.phone) !== null
}

export function telLink(phone: string | null | undefined): string | null {
  const normalized = normalizePhone(phone)
  return normalized ? `tel:+213${normalized.slice(1)}` : null
}

export function whatsappLink(phone: string | null | undefined): string | null {
  const normalized = normalizePhone(phone)
  return normalized ? `https://wa.me/213${normalized.slice(1)}` : null
}

const SOCIAL = {
  instagram: {
    base: 'https://www.instagram.com',
    hosts: new Set(['instagram.com', 'www.instagram.com']),
    username: /^[A-Za-z0-9._]{1,30}$/,
  },
  facebook: {
    base: 'https://www.facebook.com',
    hosts: new Set(['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.com', 'www.fb.com']),
    username: /^[A-Za-z0-9.]{1,50}$/,
  },
} as const

/**
 * The canonical https address for an Instagram or Facebook link or @username.
 * Returns '' for blank input (the field is cleared) and null when the input
 * is not a real address on that site.
 */
export function normalizeSocialLink(kind: 'instagram' | 'facebook', input: string): string | null {
  const site = SOCIAL[kind]
  const value = input.trim()
  if (value === '') return ''
  if (value.length > 200 || /\s/.test(value)) return null

  const handle = value.startsWith('@') ? value.slice(1) : value
  if (!handle.includes('/') && !handle.includes(':') && site.username.test(handle)) return `${site.base}/${handle}`
  if (value.startsWith('@')) return null

  let url: URL
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (!site.hosts.has(url.hostname.toLowerCase())) return null

  const path = url.pathname.replace(/\/+$/, '')
  if (path === '') return null
  let result = `${site.base}${path}`
  if (kind === 'facebook' && path === '/profile.php') {
    const id = url.searchParams.get('id')
    if (!id || !/^\d+$/.test(id)) return null
    result += `?id=${id}`
  }
  return result.length <= 200 ? result : null
}

const GATE_OPEN_PATHS = new Set([
  '/setup-profile', '/login', '/register', '/reset-password', '/privacy', '/terms', '/contact', '/safety', '/offline',
])

/** Pages a signed-in member can reach before their profile is complete. */
export function profileGateAllows(pathname: string): boolean {
  const path = pathname.split(/[?#]/)[0]
  return GATE_OPEN_PATHS.has(path) || path.startsWith('/auth/')
}
