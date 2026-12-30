'use client'

import { formatDA, paymentBalance } from '@/lib/payment-balance'
import { deadlineLabel, paymentDeadline } from '@/lib/payment-deadline'
import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Upload, CheckCircle, AlertCircle, Clock, CreditCard, Banknote, Smartphone, Landmark } from 'lucide-react'
import { createSupabaseClient } from '@/lib/supabase'
import { submitPaymentProof } from '@/services/payments'
import { isUuid } from '@/lib/messaging'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Input'
import toast from 'react-hot-toast'
import type { Event, EventParticipant, RegistrationExtra } from '@/types'

export default function PaymentPage() {
  const params = useParams<{ id: string }>()
  const id = params?.id ?? ''
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const supabase = createSupabaseClient()

  const [event, setEvent] = useState<Event | null>(null)
  const [participant, setParticipant] = useState<EventParticipant | null>(null)
  const [extras, setExtras] = useState<Pick<RegistrationExtra, 'id' | 'label' | 'amount'>[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [notes, setNotes] = useState('')
  const [uploaded, setUploaded] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (authLoading) return
    if (!user) { router.push('/login'); return }
    let active = true
    const fetchData = async () => {
      setLoading(true)
      setLoadError(false)
      if (!isUuid(id)) {
        // Payment links always use the event UUID; anything else cannot match a registration.
        if (active) { setEvent(null); setParticipant(null); setLoading(false) }
        return
      }
      try {
        // maybeSingle: a missing event or registration is a normal state rendered
        // below ("not registered"), not a load failure.
        const [eventResult, participantResult] = await Promise.all([
          supabase.from('events').select('*').eq('id', id).maybeSingle(),
          supabase.from('event_participants')
            .select('*')
            .eq('event_id', id)
            .eq('user_id', user.id)
            .maybeSingle(),
        ])
        if (eventResult.error || participantResult.error) throw eventResult.error ?? participantResult.error
        const registration = participantResult.data as EventParticipant | null
        const extrasResult = registration
          ? await supabase.from('registration_extras')
              .select('id, label, amount')
              .eq('participant_id', registration.id)
              .is('removed_at', null)
              .order('created_at')
          : null
        if (extrasResult?.error) throw extrasResult.error
        if (active) {
          setEvent(eventResult.data as unknown as Event)
          setParticipant(registration)
          setExtras(extrasResult?.data ?? [])
        }
      } catch {
        if (active) setLoadError(true)
      } finally {
        if (active) setLoading(false)
      }
    }
    void fetchData()
    return () => { active = false }
  }, [user, id, authLoading, router, supabase, retry])

  const handleUploadProof = async () => {
    if (!proofFile || !user || !participant || uploading) return

    setUploading(true)
    try {
      await submitPaymentProof(participant.id, id, proofFile, notes)
      setUploaded(true)
      toast.success('Preuve de paiement envoyée. L’organisateur va vérifier.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erreur lors de l’envoi. Réessayez.')
    } finally {
      setUploading(false)
    }
  }

  if (loading) return <div className="text-center py-16 text-[var(--ink-500)]">Chargement...</div>
  if (loadError) return <div className="page-shell py-16 text-center space-y-4" role="alert"><p>Impossible de charger le paiement.</p><Button onClick={() => setRetry(value => value + 1)}>Réessayer</Button></div>
  if (!event || !participant) return <div className="text-center py-16 text-[var(--ink-500)]">Vous n’êtes pas inscrit à cet événement.</div>
  if (event.pricing_type === 'free' || ['pending', 'waitlisted', 'cancelled', 'rejected', 'refunded', 'no_show'].includes(participant.status)) {
    return <div className="page-shell py-16 text-center space-y-4"><p>Aucun paiement requis pour le moment. Votre inscription doit être acceptée avant de payer.</p><Button onClick={() => router.push(`/events/${id}`)}>Retour à l’événement</Button></div>
  }
  const extrasTotal = extras.reduce((sum, extra) => sum + Number(extra.amount), 0)
  const { required, paid, rest } = paymentBalance(event, participant.amount_paid, extrasTotal)
  const amountDue = Math.max(0, required - paid)
  const confirmed = participant.payment_status === 'confirmed'

  return (
    <div className="page-shell py-8 pb-24 md:pb-8">
      <div className="mx-auto max-w-md">
        <div className="text-center mb-8">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--line)] bg-white">
            <CreditCard className="h-6 w-6 text-[var(--ink-700)]" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <h1 className="font-display text-[2rem] leading-none text-[var(--ink-950)]">Paiement</h1>
          <p className="mt-1 text-sm text-[var(--ink-500)]">{event.title}</p>
        </div>

        <dl className="surface-card mb-4 space-y-3 rounded-[24px] p-5 text-sm text-[var(--ink-700)]">
          <div className="flex justify-between gap-3">
            <dt>Prix</dt>
            <dd>{formatDA(event.price)}</dd>
          </div>
          {extras.map(extra => (
            <div key={extra.id} className="flex justify-between gap-3">
              <dt className="min-w-0 break-words">{extra.label}</dt>
              <dd className="shrink-0">{formatDA(Number(extra.amount))}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-3">
            <dt>Déjà payé</dt>
            <dd>{formatDA(paid)}</dd>
          </div>
          <div className="flex justify-between gap-3 border-t border-[var(--line)] pt-3 font-semibold text-[var(--ink-950)]">
            <dt>Reste</dt>
            <dd>{formatDA(rest)}</dd>
          </div>
        </dl>

        {uploaded || participant.payment_status === 'proof_uploaded' || confirmed ? (
          <div className="surface-card rounded-[28px] p-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-[18px] bg-[var(--success-soft)]">
              <CheckCircle className="w-7 h-7 text-[var(--success)]" />
            </div>
            <h2 className="font-display text-[1.5rem] text-[var(--ink-950)] mb-2">
              {confirmed ? 'Paiement confirmé' : 'Preuve envoyée'}
            </h2>
            <p className="text-sm text-[var(--ink-700)] leading-relaxed mb-6">
              {confirmed
                ? 'Votre paiement a été validé par l’organisateur.'
                : 'Votre preuve a été reçue et attend la vérification de l’organisateur.'}
            </p>
            {confirmed && rest > 0 && (
              <p className="mb-6 font-semibold text-[var(--ink-950)]">Reste à régler sur place : {formatDA(rest)}</p>
            )}
            <Button onClick={() => router.push(`/events/${id}`)}>
              Retour à l’événement
            </Button>
          </div>
        ) : amountDue > 0 && (
          <div className="space-y-4">
            {participant.payment_status === 'rejected' && <p role="alert" className="rounded-[var(--radius-xl)] bg-[var(--danger-soft)] p-4 text-sm text-[var(--danger)]">Votre preuve a été refusée. Vérifiez les instructions puis envoyez une nouvelle preuve.</p>}
            {/* Payment info */}
            <div className="surface-card rounded-[24px] p-5">
              <div className="flex justify-between items-center mb-3">
                <span className="text-sm font-semibold text-[var(--ink-700)]">Montant à payer</span>
                <span className="font-display text-[1.8rem] leading-none text-[var(--brand-dark)]">{formatDA(amountDue)}</span>
              </div>
              {paymentDeadline(event.start_date, event.payment_deadline_hours) && <p className="flex items-center gap-2 border-t border-[var(--line)] pt-3 text-sm text-[var(--ink-800)]">
                <Clock className="h-4 w-4 shrink-0 text-[var(--ink-500)]" aria-hidden="true" />
                À régler avant le <span className="font-semibold text-[var(--ink-950)]">{deadlineLabel(paymentDeadline(event.start_date, event.payment_deadline_hours)!)}</span>
              </p>}
              {event.payment_instructions && (
                <div className="mt-3 rounded-[16px] bg-[var(--bg-muted)] p-4">
                  <p className="text-xs font-semibold text-[var(--ink-700)] mb-1">Instructions de paiement</p>
                  <p className="text-sm text-[var(--ink-700)] whitespace-pre-wrap leading-relaxed">{event.payment_instructions}</p>
                </div>
              )}
            </div>

            {/* Payment methods */}
            <div className="surface-card rounded-[24px] p-5 space-y-3">
              <h3 className="font-semibold text-[var(--ink-950)]">Méthodes acceptées</h3>
              {event.payment_methods?.map(method => (
                <div key={method} className="flex items-center gap-3 p-3 rounded-[14px] bg-[var(--bg-muted)]">
                  {(() => { const Icon = method === 'cash' ? Banknote : method === 'baridimob' ? Smartphone : Landmark; return <Icon className="h-[18px] w-[18px] shrink-0 text-[var(--ink-700)]" strokeWidth={1.5} aria-hidden="true" /> })()}
                  <div>
                    <p className="font-medium text-sm text-[var(--ink-950)]">
                      {method === 'cash' ? 'Espèces à l’arrivée' :
                       method === 'baridimob' ? 'BaridiMob / CCP' :
                       method === 'ccp' ? 'Compte CCP' : 'Virement bancaire'}
                    </p>
                    {method === 'baridimob' && (
                      <p className="text-xs text-[var(--ink-500)]">Effectuez le paiement puis uploadez la capture</p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Upload proof */}
            {event.payment_methods?.some(m => ['baridimob', 'ccp', 'bank_transfer'].includes(m)) && (
              <div className="surface-card rounded-[24px] p-5 space-y-4">
                <h3 className="font-semibold text-[var(--ink-950)]">Preuve de paiement</h3>
                <p className="text-sm text-[var(--ink-500)]">
                  Après avoir effectué le paiement, uploadez une capture d’écran ou photo de la confirmation.
                </p>

                <label className={`flex flex-col items-center justify-center gap-3 p-6 border-2 border-dashed rounded-[18px] cursor-pointer transition-colors ${
                  proofFile
                    ? 'border-[var(--success)] bg-[var(--success-soft)]'
                    : 'border-[var(--line)] hover:border-[var(--brand)] hover:bg-[var(--brand-light)]'
                }`}>
                  {proofFile ? (
                    <>
                      <CheckCircle className="w-8 h-8 text-[var(--success)]" />
                      <p className="text-sm font-medium text-[var(--success)]">{proofFile.name}</p>
                      <p className="text-xs text-[var(--success)]/70">{(proofFile.size / 1024 / 1024).toFixed(1)} MB</p>
                    </>
                  ) : (
                    <>
                      <Upload className="w-8 h-8 text-[var(--ink-500)]" />
                      <p className="text-sm font-medium text-[var(--ink-700)]">Cliquez pour choisir un fichier</p>
                      <p className="text-xs text-[var(--ink-500)]">PNG, JPG, PDF — max 10MB</p>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={e => setProofFile(e.target.files?.[0] ?? null)}
                    className="hidden"
                  />
                </label>

                <Textarea
                  label="Notes (optionnel)"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Référence du virement ou précision utile…"
                  rows={2}
                />

                <div className="flex gap-2 rounded-[14px] bg-[var(--brand-light)] p-3">
                  <AlertCircle className="w-4 h-4 text-[var(--brand)] flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-[var(--ink-700)]">
                    Votre inscription sera confirmée après vérification par l’organisateur. Votre preuve reste privée.
                  </p>
                </div>

                <Button
                  fullWidth
                  onClick={handleUploadProof}
                  disabled={!proofFile}
                  loading={uploading}
                >
                  Envoyer la preuve
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
