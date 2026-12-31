'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BarChart2, ChevronRight, QrCode, Star } from 'lucide-react'
import { OrganizerShell } from '@/components/dashboard/OrganizerShell'
import { MyOfferCard } from '@/components/dashboard/MyOfferCard'
import { EventListSkeleton } from '@/components/ui/Skeleton'
import { useAuth } from '@/hooks/useAuth'
import { useOrganizerBoard } from '@/hooks/useOrganizerBoard'
import { deadlineLabel } from '@/lib/payment-deadline'
import { formatDA, inMoneyScope, paymentBalance } from '@/lib/payment-balance'

const ACCEPTED = ['approved', 'payment_pending', 'paid', 'confirmed', 'checked_in']
const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

export default function DashboardPage() {
  const router = useRouter()
  const { profile } = useAuth()
  const { events, registrations, loading } = useOrganizerBoard()
  const [now] = useState(() => Date.now())

  // Old links (/dashboard?event=<id>, from notifications and "Gérer") open that outing's page.
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('event')
    if (requested && UUID.test(requested)) router.replace(`/dashboard/outings/${requested}`)
  }, [router])

  const rows = registrations.map(r => ({ r, balance: paymentBalance(r.event, r.amount_paid, r.extras_total), accepted: ACCEPTED.includes(r.status) }))
  const money = rows.filter(row => row.r.event.pricing_type !== 'free' && inMoneyScope(row.r.event, now))
  const proofs = money.filter(row => row.accepted && row.r.payment_status === 'proof_uploaded')
  const unpaid = money.filter(row => row.accepted && row.balance.rest > 0)
  const collected = money.reduce((sum, row) => sum + row.balance.paid, 0)
  const owed = unpaid.reduce((sum, row) => sum + row.balance.rest, 0)
  const drafts = events.filter(e => e.status === 'draft')
  const requests = events
    .map(event => ({ event, count: registrations.filter(r => r.event_id === event.id && r.status === 'pending').length }))
    .filter(item => item.count > 0)

  const todo = [
    ...requests.map(({ event, count }) => ({ href: `/dashboard/outings/${event.id}`, label: `${plural(count, 'demande')} à accepter`, detail: event.title })),
    ...(proofs.length ? [{ href: '/dashboard/payments?filtre=a-verifier', label: `${plural(proofs.length, 'preuve')} à vérifier`, detail: null }] : []),
    ...(unpaid.length ? [{ href: '/dashboard/payments?filtre=impayes', label: `${plural(unpaid.length, 'impayé')} · ${formatDA(owed)}`, detail: null }] : []),
    ...(drafts.length ? [{ href: '/dashboard/outings', label: `${plural(drafts.length, 'brouillon')} à terminer`, detail: null }] : []),
  ]

  const next = events.filter(e => ['published', 'full', 'closed'].includes(e.status) && Date.parse(e.end_date) > now)
    .sort((a, b) => a.start_date.localeCompare(b.start_date))[0]
  const nextRows = next ? rows.filter(row => row.r.event_id === next.id && row.accepted) : []
  const nextPaid = nextRows.filter(row => row.balance.rest === 0).length

  return (
    <OrganizerShell
      title="Tableau de bord"
      subtitle={profile?.role === 'verified_organizer'
        ? <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent)]">Organisateur vérifié</span>
        : 'Vos sorties et vos participants, au même endroit'}
    >
      {loading ? <EventListSkeleton count={3} /> : <div className="space-y-8">
        <Link href="/dashboard/subscription" className="in-app:hidden flex items-center gap-3 rounded-2xl bg-[var(--forest)] p-4 font-semibold text-[var(--forest-ink)]">
          <Star size={18} /> Abonnement et mises à la une <ChevronRight className="ms-auto" size={18} />
        </Link>
        <MyOfferCard events={events} />
        <section aria-labelledby="todo-title">
          <h2 id="todo-title" className="mb-3 text-sm font-semibold text-[var(--ink-700)]">À faire</h2>
          {todo.length === 0 ? (
            <p className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-5 text-sm text-[var(--ink-700)]">Rien à faire pour l’instant</p>
          ) : (
            <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white">
              {todo.map(item => (
                <li key={item.href + item.label}>
                  <Link href={item.href} className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-muted)]">
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold tabular-nums text-[var(--ink-950)]">{item.label}</span>
                      {item.detail && <span className="block truncate text-xs text-[var(--ink-700)]">{item.detail}</span>}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--ink-500)] rtl:rotate-180" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {next && (
          <section aria-labelledby="next-title">
            <h2 id="next-title" className="mb-3 text-sm font-semibold text-[var(--ink-700)]">Prochaine sortie</h2>
            <div className="rounded-[var(--radius-2xl)] bg-[var(--forest)] p-5 text-[var(--forest-ink)]">
              <p className="font-display text-[1.4rem] leading-tight text-white">{next.title}</p>
              <p className="mt-1 text-sm text-[var(--forest-ink)]/75">{deadlineLabel(next.start_date)}</p>
              <p className="mt-3 text-sm tabular-nums">
                {plural(nextRows.length, 'inscrit')}{next.max_participants ? ` / ${next.max_participants}` : ''}
                {next.pricing_type !== 'free' && ` · ${plural(nextPaid, 'payé')}`}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/dashboard/check-in" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-[var(--ink-950)] transition-colors hover:bg-[var(--bg-muted)]">
                  <QrCode className="h-4 w-4" aria-hidden="true" />Scanner les billets
                </Link>
                <Link href={`/dashboard/outings/${next.id}`} className="inline-flex min-h-11 items-center rounded-full border border-white/30 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10">Gérer</Link>
              </div>
            </div>
          </section>
        )}

        {money.length > 0 && (
          <dl className="grid grid-cols-2 gap-3">
            {[['Encaissé', formatDA(collected)], ['Reste à encaisser', formatDA(owed)]].map(([label, value]) => (
              <Link key={label} href="/dashboard/payments" className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-4 transition-colors hover:bg-[var(--bg-muted)] sm:p-5">
                <dt className="text-xs font-semibold text-[var(--ink-700)]">{label}</dt>
                <dd className="mt-2 truncate font-display text-[1.5rem] leading-none tabular-nums text-[var(--ink-950)] sm:text-[1.9rem]">{value}</dd>
              </Link>
            ))}
          </dl>
        )}

        <nav aria-label="Plus" className="flex flex-wrap gap-2">
          <Link href="/dashboard/reviews" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--line-strong)] bg-white px-4 text-sm font-semibold text-[var(--ink-800)] transition-colors hover:bg-[var(--bg-muted)]"><Star className="h-4 w-4" aria-hidden="true" />Avis</Link>
          <Link href="/dashboard/stats" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--line-strong)] bg-white px-4 text-sm font-semibold text-[var(--ink-800)] transition-colors hover:bg-[var(--bg-muted)]"><BarChart2 className="h-4 w-4" aria-hidden="true" />Statistiques</Link>
        </nav>
      </div>}
    </OrganizerShell>
  )
}
