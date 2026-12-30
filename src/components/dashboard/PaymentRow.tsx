'use client'

import { Banknote, BellRing, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { balanceLine, type Balance } from '@/lib/payment-balance'
import type { OrganizerRegistration } from '@/types'

const TWELVE_HOURS = 12 * 3_600_000

function remindedLabel(at: string, now: number): string {
  const minutes = Math.max(1, Math.round((now - Date.parse(at)) / 60_000))
  return minutes < 60 ? `Relancé il y a ${minutes} min` : `Relancé il y a ${Math.round(minutes / 60)} h`
}

/** One member's money on the Paiements page. */
export function PaymentRow({ registration, balance, now, onOpen, onRecord, onRemind, onReview }: {
  registration: OrganizerRegistration
  balance: Balance
  now: number
  onOpen: () => void
  onRecord: () => void
  onRemind: () => void
  onReview: () => void
}) {
  const name = registration.profile?.full_name ?? 'ce participant'
  const reminded = registration.last_reminder_at
  const remindedRecently = !!reminded && Date.parse(reminded) >= now - TWELVE_HOURS
  return (
    <li className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <button type="button" onClick={onOpen} aria-label={`Paiements de ${name}`} className="min-w-0 flex-1 text-start">
          <span className="block truncate text-sm font-semibold text-[var(--ink-950)]">{registration.profile?.full_name}</span>
          <span className="block truncate text-xs text-[var(--ink-700)]">{registration.event.title}</span>
          <span className="mt-2 flex items-center gap-1 text-xs font-semibold tabular-nums text-[var(--ink-800)]">
            <span className="truncate">{balanceLine(balance)}</span><ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </span>
          {reminded && <span className="mt-1 block text-xs text-[var(--ink-500)]">{remindedLabel(reminded, now)}</span>}
        </button>
        <div className="flex shrink-0 flex-wrap justify-end gap-1">
          {registration.payment_status === 'proof_uploaded' && <Button size="sm" onClick={onReview}>Vérifier la preuve</Button>}
          {balance.rest > 0 && <Button size="sm" variant="secondary" aria-label={`Encaisser un paiement de ${name}`} onClick={onRecord}><Banknote className="h-4 w-4" aria-hidden="true" />Encaisser</Button>}
          {balance.rest > 0 && !remindedRecently && <Button size="sm" variant="outline" aria-label={`Relancer ${name}`} onClick={onRemind}><BellRing className="h-4 w-4" aria-hidden="true" />Relancer</Button>}
        </div>
      </div>
    </li>
  )
}
