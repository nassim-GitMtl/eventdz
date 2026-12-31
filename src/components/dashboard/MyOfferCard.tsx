'use client'

import { useEffect, useState } from 'react'
import { createSupabaseClient } from '@/lib/supabase'
import { offerLines, type Billing } from '@/lib/billing'
import type { Event } from '@/types'

/**
 * Read-only summary of the organizer's plan, shown only inside the iPhone and Android apps.
 * Plans are sold on the website; the apps may show what was bought, never what it costs or how to get it.
 */
export function MyOfferCard({ events }: { events: Event[] }) {
  const [billing, setBilling] = useState<Billing | null>(null)

  useEffect(() => {
    let active = true
    createSupabaseClient().rpc('billing', { action: 'read' }).then(result => {
      if (active && result.data) setBilling(result.data as Billing)
    })
    return () => { active = false }
  }, [])

  if (!billing) return null
  const titles = Object.fromEntries(events.map(event => [event.id, event.title]))
  const [plan, ...rest] = offerLines(billing, titles)
  return (
    <section aria-labelledby="offer-title" className="hidden in-app:block rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-5">
      <h2 id="offer-title" className="text-sm font-semibold text-[var(--ink-700)]">Mon offre</h2>
      <p className="mt-2 font-semibold tabular-nums text-[var(--ink-950)]">{plan}</p>
      {rest.length > 0 && <ul className="mt-2 space-y-1 text-sm tabular-nums text-[var(--ink-700)]">
        {rest.map(line => <li key={line}>{line}</li>)}
      </ul>}
    </section>
  )
}
