'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import { OrganizerShell } from '@/components/dashboard/OrganizerShell'
import { PaymentRow } from '@/components/dashboard/PaymentRow'
import { PaymentSheet } from '@/components/dashboard/PaymentSheet'
import { ProofReviewModal } from '@/components/dashboard/ProofReviewModal'
import { RefundRequests } from '@/components/admin/RefundRequests'
import { EmptyState } from '@/components/ui/EmptyState'
import { EventListSkeleton } from '@/components/ui/Skeleton'
import { useOrganizerBoard } from '@/hooks/useOrganizerBoard'
import { formatDA, inMoneyScope, paymentBalance, paymentErrorMessage } from '@/lib/payment-balance'
import { sendPaymentReminder } from '@/services/organizer-payments'
import { cn } from '@/lib/utils'

const ACCEPTED = ['approved', 'payment_pending', 'paid', 'confirmed', 'checked_in']
const STATES = [['a-verifier', 'À vérifier'], ['impayes', 'Impayés'], ['payes', 'Payés']] as const
type State = (typeof STATES)[number][0]

const chip = (active: boolean) => cn('min-h-9 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors',
  active ? 'bg-[var(--forest)] text-[var(--forest-ink)]' : 'bg-white text-[var(--ink-800)] ring-1 ring-inset ring-[var(--line)] hover:bg-[var(--bg-muted)]')

export default function PaymentsPage() {
  const { registrations, loading, reload } = useOrganizerBoard()
  const [now] = useState(() => Date.now())
  // ?filtre=a-verifier|impayes|payes, read once; with none, proofs first when there are any.
  const [state, setState] = useState<State | null>(() => {
    if (typeof window === 'undefined') return null
    const value = new URLSearchParams(window.location.search).get('filtre')
    return STATES.some(([key]) => key === value) ? value as State : null
  })
  const [outing, setOuting] = useState<string | null>(null)
  const [sheet, setSheet] = useState<{ id: string; view: 'summary' | 'record' } | null>(null)
  const [proofFor, setProofFor] = useState<string | null>(null)

  // Paid outings that are live or ended less than 30 days ago.
  const inScope = registrations.filter(r => r.event.pricing_type !== 'free' && inMoneyScope(r.event, now))
  const outings = [...new Map(inScope.map(r => [r.event.id, r.event])).values()].sort((a, b) => a.start_date.localeCompare(b.start_date))
  const rows = inScope.filter(r => !outing || r.event_id === outing)
    .map(r => ({ r, balance: paymentBalance(r.event, r.amount_paid, r.extras_total), accepted: ACCEPTED.includes(r.status) }))
  const accepted = rows.filter(row => row.accepted)
  const lists: Record<State, typeof rows> = {
    'a-verifier': accepted.filter(row => row.r.payment_status === 'proof_uploaded'),
    impayes: accepted.filter(row => row.balance.rest > 0),
    payes: accepted.filter(row => row.balance.rest === 0),
  }
  const current: State = state ?? (lists['a-verifier'].length ? 'a-verifier' : 'impayes')
  const collected = rows.reduce((sum, row) => sum + row.balance.paid, 0)
  const owed = lists.impayes.reduce((sum, row) => sum + row.balance.rest, 0)
  const sheetFor = sheet ? registrations.find(r => r.id === sheet.id) ?? null : null

  const remind = async (id: string) => {
    try { await sendPaymentReminder(id); toast.success('Relance envoyée'); reload() }
    catch (error) { toast.error(paymentErrorMessage(error)) }
  }

  return (
    <OrganizerShell title="Paiements" subtitle="Qui a payé, qui doit encore, et les preuves à vérifier">
      <RefundRequests />
      {loading ? <EventListSkeleton count={4} /> : outings.length === 0 ? (
        <EmptyState icon="📅" title="Aucun paiement à suivre" description="Les paiements de vos sorties payantes apparaîtront ici." />
      ) : <>
        <dl className="mb-5 grid grid-cols-3 gap-2 sm:gap-3">
          {[['Encaissé', formatDA(collected)], ['Reste à encaisser', formatDA(owed)], ['À vérifier', String(lists['a-verifier'].length)]].map(([label, value]) => (
            <div key={label} className="rounded-[var(--radius-xl)] border border-[var(--line)] bg-white p-3 sm:p-4">
              <dt className="truncate text-xs font-semibold text-[var(--ink-700)]">{label}</dt>
              <dd className="mt-1.5 truncate font-display text-[1.15rem] leading-none tabular-nums text-[var(--ink-950)] sm:text-[1.5rem]">{value}</dd>
            </div>
          ))}
        </dl>

        {outings.length > 1 && (
          <div role="group" aria-label="Choisir une sortie" className="-mx-3 mb-3 overflow-x-auto no-scrollbar px-3">
            <div className="flex min-w-max gap-2">
              <button type="button" aria-pressed={!outing} onClick={() => setOuting(null)} className={chip(!outing)}>Toutes</button>
              {outings.map(event => <button key={event.id} type="button" aria-pressed={outing === event.id} onClick={() => setOuting(event.id)} className={chip(outing === event.id)}>{event.title}</button>)}
            </div>
          </div>
        )}

        <div role="group" aria-label="Filtrer les paiements" className="mb-4 inline-flex flex-wrap gap-1 rounded-[var(--radius-md)] bg-[var(--bg-muted)] p-1">
          {STATES.map(([key, label]) => (
            <button key={key} type="button" aria-pressed={current === key} onClick={() => setState(key)}
              className={cn('min-h-9 rounded-[var(--radius-sm)] px-3 text-xs font-semibold transition-colors',
                current === key ? 'bg-white text-[var(--ink-950)] shadow-sm' : 'text-[var(--ink-700)] hover:text-[var(--ink-950)]')}>
              {label} <span className="tabular-nums text-[var(--ink-500)]">{lists[key].length}</span>
            </button>
          ))}
        </div>

        {lists[current].length === 0 ? (
          <p className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-6 text-center text-sm text-[var(--ink-700)]">
            {current === 'a-verifier' ? 'Aucune preuve à vérifier.' : current === 'impayes' ? 'Tout le monde a payé.' : 'Personne n’a encore tout payé.'}
          </p>
        ) : (
          <ul className="space-y-2">
            {lists[current].map(({ r, balance }) => (
              <PaymentRow key={r.id} registration={r} balance={balance} now={now}
                onOpen={() => setSheet({ id: r.id, view: 'summary' })}
                onRecord={() => setSheet({ id: r.id, view: 'record' })}
                onRemind={() => remind(r.id)}
                onReview={() => setProofFor(r.id)} />
            ))}
          </ul>
        )}
      </>}
      <PaymentSheet registration={sheetFor} initialView={sheet?.view} onClose={() => setSheet(null)} onChanged={reload} />
      <ProofReviewModal participantId={proofFor} onClose={() => setProofFor(null)} onDone={reload} />
    </OrganizerShell>
  )
}
