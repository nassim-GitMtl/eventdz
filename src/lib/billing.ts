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
