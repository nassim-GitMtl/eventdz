'use client'

import { useState } from 'react'
import { AlertTriangle, Banknote, BellRing, Check, CheckSquare, ChevronRight, Download, Megaphone, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Modal } from '@/components/ui/Modal'
import { Input, Textarea } from '@/components/ui/Input'
import { EmptyState } from '@/components/ui/EmptyState'
import { ParticipantContactCard } from '@/components/dashboard/ParticipantContactCard'
import { WhatsAppGroup } from './WhatsAppGroup'
import { noteKey, loadNote } from '@/lib/trip-pack'
import { RollCall } from './RollCall'
import { PaymentSheet } from '@/components/dashboard/PaymentSheet'
import { ProofReviewModal } from '@/components/dashboard/ProofReviewModal'
import { useAuth } from '@/hooks/useAuth'
import { useLocale } from '@/hooks/useLocale'
import { approveParticipant, approveParticipants, checkInParticipant, createAnnouncement, rejectParticipant } from '@/services/events'
import { sendPaymentReminder, sendPaymentReminders } from '@/services/organizer-payments'
import { participantStatusLabel, paymentStatusLabel } from '@/lib/participant-status'
import { deadlineLabel, deadlinePassed } from '@/lib/payment-deadline'
import { checkInBlock, checkInErrorMessage, checkInOpensAt } from '@/lib/check-in'
import { balanceLine, formatDA, paymentBalance, paymentErrorMessage } from '@/lib/payment-balance'
import { errorMessage } from '@/lib/error-message'
import { cn, downloadCSV, formatDate } from '@/lib/utils'
import type { Event, OrganizerRegistration } from '@/types'

const ACCEPTED = ['approved', 'payment_pending', 'paid', 'confirmed', 'checked_in']
const TWELVE_HOURS = 12 * 3_600_000
type Filter = 'all' | 'pending' | 'unpaid' | 'paid' | 'waitlisted'

/** Everything an organizer does with the members of one outing. */
export function OutingParticipants({ event, registrations, onChanged }: { event: Event; registrations: OrganizerRegistration[]; onChanged: () => void }) {
  const { user } = useAuth()
  const { t, locale } = useLocale()
  // Captured once per visit, to flag late payments and reminders sent recently.
  const [openedAt] = useState(() => Date.now())
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [bulkBusy, setBulkBusy] = useState(false)
  const [contactFor, setContactFor] = useState<OrganizerRegistration | null>(null)
  const [sheet, setSheet] = useState<{ id: string; view: 'summary' | 'record' } | null>(null)
  const [proofFor, setProofFor] = useState<string | null>(null)
  const announcementKey = noteKey(event, 'announcement')
  const [announcementOpen, setAnnouncementOpen] = useState(false)
  const [announcement, setAnnouncement] = useState({ title: '', content: '', urgent: false })

  function openAnnouncement() {
    const note = loadNote(announcementKey)
    if (note.text || note.title) setAnnouncement({title:note.title ?? '',content:note.text ?? '',urgent:false})
    setAnnouncementOpen(true)
  }
  const paidOuting = event.pricing_type !== 'free'
  const rows = registrations.map(p => ({ p, balance: paymentBalance(p.event, p.amount_paid, p.extras_total), accepted: ACCEPTED.includes(p.status) }))
  const pending = rows.filter(r => r.p.status === 'pending')
  const waitlisted = rows.filter(r => r.p.status === 'waitlisted')
  const accepted = rows.filter(r => r.accepted)
  const unpaid = paidOuting ? accepted.filter(r => r.balance.rest > 0) : []
  const settled = paidOuting ? accepted.filter(r => r.balance.rest === 0) : []
  const remindable = unpaid.filter(r => !r.p.last_reminder_at || Date.parse(r.p.last_reminder_at) < openedAt - TWELVE_HOURS)
  const collected = rows.reduce((sum, r) => sum + r.balance.paid, 0)
  const owed = unpaid.reduce((sum, r) => sum + r.balance.rest, 0)

  const needle = search.trim().toLowerCase()
  const shown = (filter === 'pending' ? pending : filter === 'waitlisted' ? waitlisted : filter === 'unpaid' ? unpaid : filter === 'paid' ? settled : rows)
    .filter(({ p }) => !needle || p.profile?.full_name?.toLowerCase().includes(needle) || p.profile?.email?.toLowerCase().includes(needle))
  const filters: [Filter, string, number][] = [
    ['all', 'Tous', rows.length],
    ['pending', 'À accepter', pending.length],
    ...(paidOuting ? [['unpaid', 'Impayés', unpaid.length], ['paid', 'Payés', settled.length]] as [Filter, string, number][] : []),
    ['waitlisted', 'Liste d’attente', waitlisted.length],
  ]

  const sheetFor = sheet ? registrations.find(p => p.id === sheet.id) ?? null : null

  const handleApproveAll = async () => {
    if (bulkBusy || !pending.length) return
    const seats = event.max_participants == null ? null : Math.max(0, event.max_participants - event.current_participants)
    const warning = seats != null && seats < pending.reduce((sum, { p }) => sum + 1 + (p.companions?.length ?? 0), 0) ? `\nIl reste ${seats} place${seats > 1 ? 's' : ''} : les premières demandes seront acceptées, dans l’ordre d’arrivée.` : ''
    if (!confirm(`Accepter ${pending.length} demande${pending.length > 1 ? 's' : ''} ?${warning}`)) return
    setBulkBusy(true)
    try {
      const oldestFirst = pending.map(r => r.p).sort((a, b) => a.created_at.localeCompare(b.created_at)).map(p => p.id)
      const result = await approveParticipants(oldestFirst, event.id, event.title)
      const done = `${result.approved} demande${result.approved > 1 ? 's' : ''} acceptée${result.approved > 1 ? 's' : ''}`
      if (result.full) toast(`${done}. L’événement est complet : ${result.remaining} demande${result.remaining > 1 ? 's restent' : ' reste'} en attente.`)
      else if (result.failed) toast(`${done}. ${result.failed} n’a pas pu être traitée, réessayez.`)
      else toast.success(done)
      if (result.approved && !result.notified) toast('Les notifications n’ont pas pu être envoyées.')
      onChanged()
    } catch (error) { toast.error(errorMessage(error)) }
    finally { setBulkBusy(false) }
  }

  const handleApprove = async (id: string) => {
    try {
      const { notified } = await approveParticipant(id)
      if (notified) toast.success('Participant approuvé')
      else toast('Participant approuvé, mais la notification n’a pas pu être envoyée.')
      onChanged()
    } catch { toast.error(t('somethingWentWrong')) }
  }
  const handleReject = async (id: string) => {
    try {
      const { notified } = await rejectParticipant(id)
      if (notified) toast.success('Participant rejeté')
      else toast('Participant rejeté, mais la notification n’a pas pu être envoyée.')
      onChanged()
    } catch { toast.error(t('somethingWentWrong')) }
  }
  const handleCheckIn = async (id: string) => {
    try { await checkInParticipant(id); toast.success('Présence enregistrée'); onChanged() }
    catch (error) { toast.error(checkInErrorMessage(error)) }
  }
  const handleRemind = async (id: string) => {
    try { await sendPaymentReminder(id); toast.success('Relance envoyée'); onChanged() }
    catch (error) { toast.error(paymentErrorMessage(error)) }
  }
  const handleRemindAll = async () => {
    if (bulkBusy || !remindable.length) return
    if (!confirm(`Relancer ${remindable.length} membre${remindable.length > 1 ? 's' : ''} qui n’${remindable.length > 1 ? 'ont' : 'a'} pas tout payé ?`)) return
    setBulkBusy(true)
    try {
      const { sent, skipped } = await sendPaymentReminders(event.id)
      const message = `${sent} relance${sent > 1 ? 's' : ''} envoyée${sent > 1 ? 's' : ''}${skipped ? ` · ${skipped} déjà relancé${skipped > 1 ? 's' : ''} il y a moins de 12 h` : ''}`
      if (sent) toast.success(message)
      else toast(message)
      onChanged()
    } catch (error) { toast.error(paymentErrorMessage(error)) }
    finally { setBulkBusy(false) }
  }

  const handleExportCSV = () => {
    downloadCSV(shown.map(({ p, balance }) => ({
      Accompagnants: p.companions?.join(', ') ?? '',
      Nom: p.profile?.full_name ?? '', Email: p.profile?.email ?? '',
      Téléphone: p.profile?.phone ?? '', Statut: participantStatusLabel(p.status).label,
      Paiement: p.payment_status ? paymentStatusLabel(p.payment_status).label : '',
      Payé: paidOuting ? balance.paid : '', Reste: paidOuting ? balance.rest : '',
      "Date d'inscription": formatDate(p.created_at, locale, 'dd/MM/yyyy HH:mm'),
      "Contact urgence": p.emergency_contact_name ?? '',
      "Téléphone urgence": p.emergency_contact_phone ?? '',
      Message: p.notes ?? '',
    })), `participants-${event.title}.csv`)
  }

  const handleAnnouncement = async () => {
    if (!user || !announcement.title || !announcement.content) return
    try {
      const { notified, recipients } = await createAnnouncement(event.id, user.id, announcement.title, announcement.content, announcement.urgent)
      if (!recipients) toast.success('Annonce publiée. Aucun participant confirmé à prévenir pour le moment.')
      else if (notified) toast.success(`${announcement.urgent ? 'Alerte urgente envoyée' : 'Annonce envoyée'} à ${recipients} participant${recipients > 1 ? 's' : ''}`)
      else toast('Annonce publiée, mais les notifications n’ont pas pu être envoyées.')
      try { localStorage.removeItem(announcementKey) } catch { /* storage unavailable */ }
      setAnnouncementOpen(false)
      setAnnouncement({ title: '', content: '', urgent: false })
    } catch { toast.error(t('somethingWentWrong')) }
  }

  return (
    <div>
      <div className="mb-5 grid gap-2 sm:grid-cols-2">
        <RollCall key={event.id} event={event} rows={accepted.map(r => r.p)} onContact={setContactFor} onAnnounce={openAnnouncement} />
        {accepted.length > 0 && <WhatsAppGroup key={`group-${event.id}`} rows={accepted.map(r => r.p)} title={event.title} />}
      </div>
      {paidOuting && accepted.length > 0 && (
        <dl className="mb-5 grid grid-cols-3 gap-2 sm:gap-3">
          {[['Encaissé', formatDA(collected)], ['Reste', formatDA(owed)], ['Payés', `${settled.length} / ${accepted.length}`]].map(([label, value]) => (
            <div key={label} className="rounded-[var(--radius-xl)] border border-[var(--line)] bg-white p-3 sm:p-4">
              <dt className="text-xs font-semibold text-[var(--ink-700)]">{label}</dt>
              <dd className="mt-1.5 truncate font-display text-[1.15rem] leading-none tabular-nums text-[var(--ink-950)] sm:text-[1.5rem]">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        <Input placeholder="Rechercher un participant" value={search} onChange={change => setSearch(change.target.value)} className="w-full sm:w-64" />
        <Button variant="outline" size="sm" onClick={handleExportCSV}><Download className="h-4 w-4" aria-hidden="true" />Exporter CSV</Button>
        <Button size="sm" variant="outline" onClick={openAnnouncement}><Megaphone className="h-4 w-4" aria-hidden="true" />Annonce</Button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Filtrer les participants" className="flex flex-wrap gap-1 rounded-[var(--radius-md)] bg-[var(--bg-muted)] p-1">
          {filters.map(([value, label, count]) => (
            <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}
              className={cn('min-h-9 rounded-[var(--radius-sm)] px-3 text-xs font-semibold transition-colors',
                filter === value ? 'bg-white text-[var(--ink-950)] shadow-sm' : 'text-[var(--ink-700)] hover:text-[var(--ink-950)]')}>
              {label} <span className="tabular-nums text-[var(--ink-500)]">{count}</span>
            </button>
          ))}
        </div>
        <div className="ms-auto flex flex-wrap gap-2">
          {remindable.length > 0 && (
            <Button size="sm" variant="outline" loading={bulkBusy} onClick={handleRemindAll}>
              <BellRing className="h-4 w-4" aria-hidden="true" />Relancer les impayés ({remindable.length})
            </Button>
          )}
          {pending.length > 0 && (
            <Button size="sm" variant="success" loading={bulkBusy} onClick={handleApproveAll}>
              <Check className="h-4 w-4" aria-hidden="true" />Tout accepter ({pending.length})
            </Button>
          )}
        </div>
      </div>

      {shown.length === 0 ? <EmptyState icon="👥" title="Aucun participant" /> : (
        <div className="space-y-2">
          {shown.map(({ p, balance, accepted: isAccepted }) => {
            const name = p.profile?.full_name ?? 'ce participant'
            // "Présent" only when the database will accept it; otherwise say when it will.
            const block = checkInBlock(event, p, openedAt)
            const checkInHint = block === 'unpaid' ? 'Présent possible une fois le paiement confirmé'
              : block === 'too_early' ? `Présent possible dès le ${deadlineLabel(checkInOpensAt(event.start_date))}` : null
            const late = (p.status === 'payment_pending' || p.status === 'approved') && paidOuting
              && !['proof_uploaded', 'confirmed'].includes(p.payment_status ?? '') && deadlinePassed(event.start_date, event.payment_deadline_hours, openedAt)
            const owes = paidOuting && isAccepted && balance.rest > 0
            const remindedRecently = !!p.last_reminder_at && Date.parse(p.last_reminder_at) >= openedAt - TWELVE_HOURS
            return (
              <div key={p.id} className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    {!!p.companions?.length && <p className="text-xs break-words">Groupe de {p.companions.length + 1} · Avec {p.companions.join(', ')}</p>}
                    <button type="button" aria-label={`Voir la fiche de ${p.profile?.full_name ?? 'ce participant'}`} onClick={() => setContactFor(p)} className="block max-w-full truncate text-start text-sm font-semibold text-[var(--ink-950)] underline-offset-2 hover:underline">{p.profile?.full_name}</button>
                    <p className="truncate text-xs text-[var(--ink-700)]">{p.profile?.email}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      <Badge variant={participantStatusLabel(p.status).tone}>{participantStatusLabel(p.status).label}</Badge>
                      {p.payment_status && <Badge variant={paymentStatusLabel(p.payment_status).tone}>{paymentStatusLabel(p.payment_status).label}</Badge>}
                      {late && <Badge variant="danger">Paiement en retard</Badge>}
                    </div>
                    {paidOuting && isAccepted && (
                      <button type="button" onClick={() => setSheet({ id: p.id, view: 'summary' })} aria-label={`Paiements de ${name} : ${balanceLine(balance)}`}
                        className="mt-2 inline-flex max-w-full items-center gap-1 text-start text-xs font-semibold tabular-nums text-[var(--ink-800)] underline-offset-2 hover:underline">
                        <span className="truncate">{balanceLine(balance)}</span><ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </button>
                    )}
                    {checkInHint && <p className="mt-2 text-xs text-[var(--ink-700)]">{checkInHint}</p>}
                  </div>
                  <div className="flex shrink-0 flex-wrap justify-end gap-1">
                    {(p.status === 'pending' || p.status === 'waitlisted') && (
                      <>
                        <Button size="sm" variant="success" aria-label={`Accepter ${name}`} onClick={() => handleApprove(p.id)}><Check className="h-4 w-4" aria-hidden="true" />Accepter</Button>
                        <Button size="sm" variant="outline" aria-label={`Refuser ${name}`} onClick={() => handleReject(p.id)}><X className="h-4 w-4" aria-hidden="true" />Refuser</Button>
                      </>
                    )}
                    {p.payment_status === 'proof_uploaded' && <Button size="sm" onClick={() => setProofFor(p.id)}>Vérifier la preuve</Button>}
                    {owes && <Button size="sm" variant="secondary" aria-label={`Encaisser un paiement de ${name}`} onClick={() => setSheet({ id: p.id, view: 'record' })}><Banknote className="h-4 w-4" aria-hidden="true" />Encaisser</Button>}
                    {owes && !remindedRecently && <Button size="sm" variant="outline" aria-label={`Relancer ${name}`} onClick={() => handleRemind(p.id)}><BellRing className="h-4 w-4" aria-hidden="true" />Relancer</Button>}
                    {block === null && (
                      <Button size="sm" variant="secondary" aria-label={`Marquer ${name} présent`} onClick={() => handleCheckIn(p.id)}>
                        <CheckSquare className="h-4 w-4" aria-hidden="true" />Présent
                      </Button>
                    )}
                  </div>
                </div>
                {(p.notes || p.emergency_contact_name) && (
                  <dl className="mt-3 space-y-1.5 border-t border-[var(--line)] pt-3 text-xs">
                    {p.notes && <div className="flex gap-2"><dt className="shrink-0 text-[var(--ink-500)]">Message</dt><dd dir="auto" className="whitespace-pre-wrap break-words text-[var(--ink-800)] [overflow-wrap:anywhere]">{p.notes}</dd></div>}
                    {p.emergency_contact_name && <div className="flex gap-2"><dt className="shrink-0 text-[var(--ink-500)]">Urgence</dt><dd className="text-[var(--ink-800)]">{p.emergency_contact_name}{p.emergency_contact_phone && <> · <a className="tabular-nums underline" href={`tel:${p.emergency_contact_phone.replace(/[^\d+]/g, '')}`}>{p.emergency_contact_phone}</a></>}</dd></div>}
                  </dl>
                )}
              </div>
            )
          })}
        </div>
      )}

      <ParticipantContactCard participant={contactFor} draftKey={contactFor ? noteKey(event,contactFor.id) : undefined} onClose={() => setContactFor(null)} />
      <PaymentSheet registration={sheetFor} initialView={sheet?.view} onClose={() => setSheet(null)} onChanged={onChanged} />
      <ProofReviewModal participantId={proofFor} onClose={() => setProofFor(null)} onDone={onChanged} />

      <Modal isOpen={announcementOpen} onClose={() => setAnnouncementOpen(false)} title="Envoyer une annonce" size="md">
        <div className="space-y-3">
          <Input label="Titre" value={announcement.title} onChange={change => setAnnouncement(prev => ({ ...prev, title: change.target.value }))} placeholder="Ex: Changement de lieu..." />
          <Textarea label="Message" value={announcement.content} onChange={change => setAnnouncement(prev => ({ ...prev, content: change.target.value }))} placeholder="Votre message aux participants..." rows={4} />
          <label className={cn('flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border p-3 transition-colors', announcement.urgent ? 'border-[var(--danger)]/25 bg-[var(--danger-soft)]' : 'border-[var(--line)] bg-white')}>
            <input type="checkbox" checked={announcement.urgent} onChange={change => setAnnouncement(prev => ({ ...prev, urgent: change.target.checked }))} className="mt-0.5 h-4 w-4 accent-[var(--danger)]" />
            <span className="text-sm">
              <span className="flex items-center gap-1.5 font-semibold text-[var(--ink-950)]"><AlertTriangle className="h-4 w-4 text-[var(--danger)]" aria-hidden="true" />Urgent</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-[var(--ink-500)]">Changement de dernière minute : prévient aussi les membres en attente, même s’ils ont coupé les annonces, et l’épingle dans le groupe de l’événement.</span>
            </span>
          </label>
          <Button fullWidth onClick={handleAnnouncement} disabled={!announcement.title || !announcement.content}>
            {announcement.urgent ? 'Envoyer l’alerte urgente' : 'Envoyer à tous les participants'}
          </Button>
        </div>
      </Modal>
    </div>
  )
}
