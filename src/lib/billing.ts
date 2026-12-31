export const offers = {
  free: { name: 'Gratuit', price: 0, credits: 0 },
  pro: { name: 'Pro', price: 2500, credits: 2 },
  agency: { name: 'Agence', price: 6000, credits: 5 },
  trial: { name: 'Essai Pro', price: 0, credits: 2 },
  credit: { name: 'Une mise à la une', price: 1000, credits: 1 },
}
export type Product = keyof typeof offers
export type Billing = {
  plan?: Product
  expires?: string
  used: number
  included: number
  extra: number
  active?: Record<string, string>
  orders?: {
    id: string
    full_name: string
    amount: number
    reference: string
    product: Product
    state: 'approved' | 'pending' | 'rejected'
    starts_at?: string
    ends_at?: string
    created_at: string
  }[]
}

const offerDate = (iso: string) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Algiers' }).format(new Date(iso))

/**
 * What the organizer already has, for the apps' read-only "Mon offre" card.
 * The app stores forbid prices and calls to buy outside their payment system,
 * so these lines only describe the current plan, never what it costs or where to get it.
 */
export function offerLines(billing: Billing, titles: Record<string, string>): string[] {
  const until = billing.expires ? offerDate(billing.expires) : ''
  const plan = billing.plan === 'pro' ? `Pro · actif jusqu’au ${until}`
    : billing.plan === 'agency' ? `Agence · active jusqu’au ${until}`
    : billing.plan === 'trial' ? `Essai Pro · jusqu’au ${until}`
    : 'Offre gratuite'
  const available = Math.max(0, billing.included) + Math.max(0, billing.extra)
  const lines = [plan]
  if (billing.plan || available > 0) lines.push(`Mises à la une disponibles : ${available}`)
  for (const [id, ends] of Object.entries(billing.active ?? {}))
    lines.push(`« ${titles[id] ?? 'Votre sortie'} » à la une jusqu’au ${offerDate(ends)}`)
  return lines
}
