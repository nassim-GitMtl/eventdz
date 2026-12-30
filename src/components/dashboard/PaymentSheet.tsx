'use client'

import { useEffect, useState } from 'react'
import { Banknote, BellRing, MessageCircle, Pencil, Plus, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useLocale } from '@/hooks/useLocale'
import { whatsappLink } from '@/lib/profile-contact'
import {
  METHOD_LABELS, RECORD_METHODS, type RecordMethod, defaultMethod, formatDA, parseAmount, paymentBalance,
  paymentErrorMessage, reminderText,
} from '@/lib/payment-balance'
import {
  addRegistrationExtra, correctPayment, getRegistrationLedger, recordPayment, removeRegistrationExtra,
  sendPaymentReminder, voidPayment,
} from '@/services/organizer-payments'
import { cn, formatDate } from '@/lib/utils'
import type { OrganizerRegistration, PaymentEntry, RegistrationExtra } from '@/types'

type View = { kind: 'summary' } | { kind: 'record'; payment?: PaymentEntry } | { kind: 'cancel'; payment: PaymentEntry } | { kind: 'extra' }
type Ledger = { payments: PaymentEntry[]; extras: RegistrationExtra[] }

/** One member's money for one outing: what is owed, what was paid, and every action on it. */
export function PaymentSheet({ registration, initialView = 'summary', onClose, onChanged }: {
  registration: OrganizerRegistration | null
  initialView?: 'summary' | 'record'
  onClose: () => void
  onChanged: () => void
}) {
  const open = !!registration && registration.event.pricing_type !== 'free'
  return (
    <Modal isOpen={open} onClose={onClose} title={registration?.profile?.full_name ?? 'Paiement'} size="md">
      {open && <SheetBody key={registration.id} registration={registration} initialView={initialView} onChanged={onChanged} />}
    </Modal>
  )
}

function SheetBody({ registration, initialView, onChanged }: { registration: OrganizerRegistration; initialView: 'summary' | 'record'; onChanged: () => void }) {
  const { locale } = useLocale()
  const event = registration.event
  const [view, setView] = useState<View>(initialView === 'record' ? { kind: 'record' } : { kind: 'summary' })
  const [ledger, setLedger] = useState<Ledger | null>(null)
  const [version, setVersion] = useState(0)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    getRegistrationLedger(registration.id)
      .then(result => { if (active) setLedger(result) })
      .catch(() => { if (active) toast.error('Impossible de charger les paiements.') })
    return () => { active = false }
  }, [registration.id, version])

  // The ledger is fresher than the list the sheet was opened from.
  const paid = ledger ? ledger.payments.filter(p => p.status === 'confirmed').reduce((sum, p) => sum + p.amount, 0) : Number(registration.amount_paid ?? 0)
  const activeExtras = ledger ? ledger.extras.filter(x => !x.removed_at) : []
  const extrasTotal = ledger ? activeExtras.reduce((sum, x) => sum + x.amount, 0) : registration.extras_total
  const balance = paymentBalance(event, paid, extrasTotal)

  const run = async (action: () => Promise<void>, success: string, next: View = { kind: 'summary' }) => {
    if (busy) return
    setBusy(true)
    try {
      await action()
      toast.success(success)
      setView(next)
      setVersion(value => value + 1)
      onChanged()
    } catch (error) {
      toast.error(paymentErrorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  const phoneLink = whatsappLink(registration.profile?.phone)
  const message = reminderText({
    firstName: (registration.profile?.full_name ?? '').trim().split(/\s+/)[0] || 'à vous',
    title: event.title,
    dateLabel: formatDate(event.start_date, locale, 'EEE d MMM'),
    rest: balance.rest,
    instructions: event.payment_instructions,
  })

  if (view.kind === 'record') {
    return <PaymentForm
      busy={busy}
      initialAmount={view.payment ? view.payment.amount : balance.rest}
      maxAmount={view.payment ? balance.rest + view.payment.amount : balance.rest}
      initialMethod={view.payment && (RECORD_METHODS as readonly string[]).includes(view.payment.payment_method) ? view.payment.payment_method as RecordMethod : defaultMethod(event.payment_methods)}
      initialNote={view.payment?.note ?? ''}
      onBack={() => setView({ kind: 'summary' })}
      onSubmit={(amount, method, note) => view.payment
        ? run(() => correctPayment(view.payment!.id, amount, method, note), 'Paiement corrigé')
        : run(() => recordPayment(registration.id, amount, method, note), 'Paiement enregistré')} />
  }

  if (view.kind === 'cancel') return <CancelForm busy={busy} payment={view.payment} onBack={() => setView({ kind: 'summary' })}
    onSubmit={reason => run(() => voidPayment(view.payment.id, reason), 'Paiement annulé')} />

  if (view.kind === 'extra') return <ExtraForm busy={busy} onBack={() => setView({ kind: 'summary' })}
    onSubmit={(label, amount) => run(() => addRegistrationExtra(registration.id, label, amount), 'Supplément ajouté')} />

  return (
    <div className="space-y-5">
      <div className="rounded-[var(--radius-xl)] bg-[var(--bg-muted)] p-4">
        <p className="truncate text-sm font-semibold text-[var(--ink-950)]">{event.title}</p>
        <p className="mt-1 text-xs text-[var(--ink-700)] tabular-nums">
          {event.pricing_type === 'deposit' && event.deposit_amount ? `Acompte ${formatDA(event.deposit_amount)} · ` : ''}Prix {formatDA(event.price)}
          {extrasTotal > 0 && <> · Suppléments {formatDA(extrasTotal)} · Total {formatDA(balance.priceTotal)}</>}
        </p>
        <p className="mt-3 font-display text-[1.35rem] leading-tight tabular-nums text-[var(--ink-950)]">
          Payé {formatDA(balance.paid)} · Reste {formatDA(balance.rest)}
        </p>
      </div>

      {balance.rest > 0 && <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => setView({ kind: 'record' })}><Banknote className="h-4 w-4" aria-hidden="true" />Encaisser</Button>
        <Button size="sm" variant="outline" loading={busy} onClick={() => run(() => sendPaymentReminder(registration.id), 'Relance envoyée')}>
          <BellRing className="h-4 w-4" aria-hidden="true" />Relancer
        </Button>
        {phoneLink && <a href={`${phoneLink}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer"
          className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[var(--line-strong)] bg-white px-4 text-sm font-semibold text-[var(--ink-800)] transition-colors hover:bg-[var(--bg-muted)]">
          <MessageCircle className="h-4 w-4" aria-hidden="true" />WhatsApp
        </a>}
      </div>}

      <section aria-label="Paiements">
        <h3 className="mb-2 text-sm font-semibold text-[var(--ink-950)]">Paiements</h3>
        {!ledger ? <p className="text-sm text-[var(--ink-500)]">Chargement…</p>
          : ledger.payments.length === 0 ? <p className="text-sm text-[var(--ink-500)]">Aucun paiement pour l’instant.</p>
          : <ul className="divide-y divide-[var(--line)] rounded-[var(--radius-xl)] border border-[var(--line)]">
            {ledger.payments.map(payment => {
              const cancelled = !!payment.voided_at
              const state = cancelled ? (payment.void_reason ? `Annulé · ${payment.void_reason}` : 'Annulé')
                : payment.status === 'proof_uploaded' ? 'Preuve à vérifier' : payment.status === 'rejected' ? 'Preuve refusée' : null
              return <li key={payment.id} className="flex items-start justify-between gap-3 p-3 text-sm">
                <div className="min-w-0">
                  <p className={cn('tabular-nums text-[var(--ink-950)]', (cancelled || payment.status === 'rejected') && 'text-[var(--ink-500)] line-through')}>
                    {formatDate(payment.created_at, locale, 'd MMM')} · {METHOD_LABELS[payment.payment_method] ?? payment.payment_method} · {formatDA(payment.amount)}
                  </p>
                  {payment.note && <p dir="auto" className="mt-0.5 break-words text-xs text-[var(--ink-700)]">« {payment.note} »</p>}
                  {state && <p className="mt-0.5 text-xs text-[var(--ink-500)]">{state}</p>}
                </div>
                {payment.status === 'confirmed' && <div className="flex shrink-0 gap-1">
                  <button type="button" onClick={() => setView({ kind: 'record', payment })} aria-label={`Modifier le paiement de ${formatDA(payment.amount)}`} className="icon-btn h-9 w-9 text-[var(--ink-500)] hover:text-[var(--ink-950)]"><Pencil className="h-4 w-4" aria-hidden="true" /></button>
                  <button type="button" onClick={() => setView({ kind: 'cancel', payment })} aria-label={`Annuler le paiement de ${formatDA(payment.amount)}`} className="icon-btn h-9 w-9 text-[var(--danger)] hover:bg-[var(--danger-soft)]"><X className="h-4 w-4" aria-hidden="true" /></button>
                </div>}
              </li>
            })}
          </ul>}
      </section>

      <section aria-label="Suppléments">
        <h3 className="mb-2 text-sm font-semibold text-[var(--ink-950)]">Suppléments</h3>
        {activeExtras.length > 0 && <ul className="mb-2 divide-y divide-[var(--line)] rounded-[var(--radius-xl)] border border-[var(--line)]">
          {activeExtras.map(extra => <li key={extra.id} className="flex items-center justify-between gap-3 p-3 text-sm">
            <span dir="auto" className="min-w-0 break-words text-[var(--ink-950)]">{extra.label} · <span className="tabular-nums">{formatDA(extra.amount)}</span></span>
            <button type="button" disabled={busy} onClick={() => run(() => removeRegistrationExtra(extra.id), 'Supplément retiré')} className="shrink-0 text-xs font-semibold text-[var(--danger)] underline-offset-2 hover:underline">Retirer</button>
          </li>)}
        </ul>}
        <Button size="sm" variant="outline" onClick={() => setView({ kind: 'extra' })}><Plus className="h-4 w-4" aria-hidden="true" />Ajouter un supplément</Button>
      </section>
    </div>
  )
}

function PaymentForm({ busy, initialAmount, maxAmount, initialMethod, initialNote, onBack, onSubmit }: {
  busy: boolean
  initialAmount: number
  maxAmount: number
  initialMethod: RecordMethod
  initialNote: string
  onBack: () => void
  onSubmit: (amount: number, method: RecordMethod, note: string) => void
}) {
  const [amountText, setAmountText] = useState(initialAmount > 0 ? String(Math.round(initialAmount)) : '')
  const [method, setMethod] = useState<RecordMethod>(initialMethod)
  const [note, setNote] = useState(initialNote)
  const amount = parseAmount(amountText)
  const tooMuch = amount != null && amount > maxAmount
  const error = tooMuch ? `Le montant dépasse le reste à payer (${formatDA(maxAmount)})` : undefined
  return (
    <form className="space-y-4" onSubmit={submit => { submit.preventDefault(); if (amount != null && !tooMuch) onSubmit(amount, method, note) }}>
      <Input label="Montant (DA)" inputMode="numeric" autoComplete="off" value={amountText} error={error}
        onChange={change => setAmountText(change.target.value.replace(/[^\d\s]/g, ''))} />
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-[var(--ink-800)]">Moyen</legend>
        <div className="flex flex-wrap gap-2">
          {RECORD_METHODS.map(option => (
            <button key={option} type="button" aria-pressed={method === option} onClick={() => setMethod(option)}
              className={cn('min-h-9 rounded-full px-4 text-sm font-semibold transition-colors',
                method === option ? 'bg-[var(--forest)] text-[var(--forest-ink)]' : 'bg-white text-[var(--ink-800)] ring-1 ring-inset ring-[var(--line)] hover:bg-[var(--bg-muted)]')}>
              {METHOD_LABELS[option]}
            </button>
          ))}
        </div>
      </fieldset>
      <Input label="Note (facultatif)" maxLength={500} value={note} onChange={change => setNote(change.target.value)} placeholder="Ex : acompte reçu au départ" />
      <div className="flex gap-2">
        <Button type="button" variant="outline" fullWidth disabled={busy} onClick={onBack}>Retour</Button>
        <Button type="submit" fullWidth loading={busy} disabled={amount == null || tooMuch}>Enregistrer</Button>
      </div>
    </form>
  )
}

function CancelForm({ busy, payment, onBack, onSubmit }: { busy: boolean; payment: PaymentEntry; onBack: () => void; onSubmit: (reason: string) => void }) {
  const [reason, setReason] = useState('')
  return (
    <form className="space-y-4" onSubmit={submit => { submit.preventDefault(); onSubmit(reason) }}>
      <p className="text-sm font-semibold text-[var(--ink-950)]">Annuler ce paiement de {formatDA(payment.amount)} ?</p>
      <p className="text-sm text-[var(--ink-700)]">Il reste visible dans l’historique, barré. Le membre est prévenu.</p>
      <Input label="Raison (facultatif)" maxLength={200} value={reason} onChange={change => setReason(change.target.value)} />
      <div className="flex gap-2">
        <Button type="button" variant="outline" fullWidth disabled={busy} onClick={onBack}>Garder</Button>
        <Button type="submit" variant="danger" fullWidth loading={busy}>Annuler le paiement</Button>
      </div>
    </form>
  )
}

function ExtraForm({ busy, onBack, onSubmit }: { busy: boolean; onBack: () => void; onSubmit: (label: string, amount: number) => void }) {
  const [label, setLabel] = useState('')
  const [amountText, setAmountText] = useState('')
  const amount = parseAmount(amountText)
  const cleanLabel = label.trim()
  const valid = cleanLabel.length >= 1 && cleanLabel.length <= 80 && amount != null && amount <= 1_000_000
  return (
    <form className="space-y-4" onSubmit={submit => { submit.preventDefault(); if (valid && amount != null) onSubmit(cleanLabel, amount) }}>
      <Input label="Libellé" maxLength={80} value={label} onChange={change => setLabel(change.target.value)} placeholder="Ex : Chambre individuelle" />
      <Input label="Montant (DA)" inputMode="numeric" autoComplete="off" value={amountText}
        error={amount != null && amount > 1_000_000 ? 'Au plus 1 000 000 DA' : undefined}
        onChange={change => setAmountText(change.target.value.replace(/[^\d\s]/g, ''))} />
      <div className="flex gap-2">
        <Button type="button" variant="outline" fullWidth disabled={busy} onClick={onBack}>Retour</Button>
        <Button type="submit" fullWidth loading={busy} disabled={!valid}>Ajouter</Button>
      </div>
    </form>
  )
}
