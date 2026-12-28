'use client'

import { useEffect, useState } from 'react'
import QRCode from 'react-qr-code'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { createSupabaseClient } from '@/lib/supabase'
import { errorMessage } from '@/lib/error-message'
import type { Event, EventParticipant } from '@/types'
import type { RefundRequest } from '@/types/database'
import toast from 'react-hot-toast'

export function RegistrationActions({ event, registration, onCancel, ended = false }: { event: Event; registration: EventParticipant; onCancel: (row: EventParticipant) => void; ended?: boolean }) {
  const [cancelOpen, setCancelOpen] = useState(false)
  const [ticketOpen, setTicketOpen] = useState(false)
  const [refund, setRefund] = useState(false)
  const [busy, setBusy] = useState(false)
  const [request, setRequest] = useState<RefundRequest | null>(null)
  const paid = registration.payment_status === 'confirmed' || (registration.amount_paid ?? 0) > 0
  const cancelled = registration.status === 'cancelled'
  const eligible = event.status === 'published' && ['approved','paid','confirmed','checked_in'].includes(registration.status) && (event.pricing_type === 'free' || registration.payment_status === 'confirmed')
  useEffect(() => {
    let active = true
    void createSupabaseClient().from('refund_requests').select('*').eq('participant_id', registration.id).maybeSingle().then(({ data }) => { if (active) setRequest(data) })
    return () => { active = false }
  }, [registration.id, registration.status])
  async function cancel() {
    if (busy) return
    setBusy(true)
    try {
      const { data, error } = await createSupabaseClient().rpc('cancel_registration', { registration_id: registration.id, request_refund: refund })
      if (error) throw error
      onCancel(data as unknown as EventParticipant)
      setCancelOpen(false)
      toast.success(refund && paid ? 'Annulation et demande de remboursement enregistrées' : 'Participation annulée')
    } catch (error) { toast.error(errorMessage(error)) }
    finally { setBusy(false) }
  }
  if (ended && !cancelled && !request) return null
  return <div className="space-y-3 border-t border-[var(--line)] pt-4">
    {!ended && eligible && registration.ticket_token && <Button variant="outline" fullWidth onClick={() => setTicketOpen(true)}>Afficher mon billet QR</Button>}
    {!ended && !cancelled && ['pending','waitlisted','approved','payment_pending','paid','confirmed'].includes(registration.status) && <Button variant="ghost" fullWidth onClick={() => setCancelOpen(true)}>Annuler ma participation</Button>}
    {cancelled && <p className="text-sm text-[var(--ink-700)]">Inscription annulée. Contactez l’organisateur pour une nouvelle demande.</p>}
    {request && <div className="rounded-xl bg-[var(--bg-muted)] p-3 text-sm"><p className="font-semibold">Remboursement : {request.status === 'pending' ? 'demande en attente' : 'demande traitée'}</p>{request.resolution_note && <p className="mt-2 whitespace-pre-wrap">{request.resolution_note}</p>}<p className="mt-2 text-xs">Ce suivi ne constitue pas une preuve de virement.</p></div>}
    <Modal isOpen={ticketOpen} onClose={() => setTicketOpen(false)} title="Mon billet" size="sm"><div className="space-y-4 text-center"><p className="font-semibold">{event.title}</p><div className="mx-auto w-fit bg-white p-4"><QRCode value={`eventdz:ticket:${event.id}:${registration.ticket_token}`} size={200} /></div><p className="text-sm text-[var(--ink-700)]">Présentez ce billet à l’organisateur. Ne partagez pas votre code.</p><p className="break-all text-xs text-[var(--ink-700)]">{registration.ticket_token}</p></div></Modal>
    <Modal isOpen={cancelOpen} onClose={() => !busy && setCancelOpen(false)} title="Annuler ma participation" size="sm"><div className="space-y-4"><p className="text-sm">Votre inscription sera annulée et votre place libérée si elle était confirmée.</p><div className="rounded-xl bg-[var(--bg-muted)] p-4 text-sm"><h3 className="font-semibold">Conditions de l’organisateur</h3><p className="mt-2 whitespace-pre-wrap">{event.cancellation_policy || 'Aucune condition de remboursement n’a été renseignée. Contactez l’organisateur.'}</p></div><p className="text-sm">Aucun remboursement automatique n’est effectué. Toute restitution est à convenir et à réaliser avec l’organisateur.</p>{paid && <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={refund} onChange={e => setRefund(e.target.checked)} />Demander à l’organisateur d’examiner un remboursement</label>}<div className="flex justify-end gap-2"><Button variant="outline" disabled={busy} onClick={() => setCancelOpen(false)}>Conserver ma place</Button><Button variant="danger" loading={busy} onClick={cancel}>Confirmer l’annulation</Button></div></div></Modal>
  </div>
}
