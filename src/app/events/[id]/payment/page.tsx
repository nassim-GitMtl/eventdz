'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Upload, CheckCircle, AlertCircle } from 'lucide-react'
import { createSupabaseClient } from '@/lib/supabase'
import { uploadFile } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Input'
import toast from 'react-hot-toast'
import type { Event, EventParticipant } from '@/types'

export default function PaymentPage() {
  const params = useParams<{ id: string }>()
  const id = params?.id ?? ''
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const supabase = createSupabaseClient()

  const [event, setEvent] = useState<Event | null>(null)
  const [participant, setParticipant] = useState<EventParticipant | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [notes, setNotes] = useState('')
  const [uploaded, setUploaded] = useState(false)

  useEffect(() => {
    if (authLoading) return
    if (!user) { router.push('/login'); return }
    fetchData()
  }, [user, id, authLoading])

  const fetchData = async () => {
    if (!user) return
    setLoading(true)
    try {
      const [{ data: eventData }, { data: participantData }] = await Promise.all([
        supabase.from('events').select('*').eq('id', id).single(),
        supabase.from('event_participants')
          .select('*')
          .eq('event_id', id)
          .eq('user_id', user.id)
          .single(),
      ])
      setEvent(eventData as unknown as Event)
      setParticipant(participantData as unknown as EventParticipant)
    } finally {
      setLoading(false)
    }
  }

  const handleUploadProof = async () => {
    if (!proofFile || !user || !participant) return
    if (proofFile.size > 10 * 1024 * 1024) {
      toast.error('Fichier trop volumineux (max 10MB)')
      return
    }

    setUploading(true)
    try {
      const path = `payment-proofs/${user.id}/${Date.now()}-${proofFile.name}`
      const url = await uploadFile('payment-proofs', path, proofFile)

      // Create payment record
      const { data: payment } = await supabase.from('payments').insert({
        participant_id: participant.id,
        event_id: id,
        amount: event?.price ?? 0,
        currency: 'DZD',
        payment_method: participant.payment_method ?? 'baridimob',
        status: 'proof_uploaded',
      }).select().single()

      if (payment) {
        await supabase.from('payment_proofs').insert({
          payment_id: payment.id,
          url,
          storage_path: path,
          notes: notes || null,
        })

        await supabase.from('event_participants').update({
          payment_status: 'proof_uploaded',
          updated_at: new Date().toISOString(),
        }).eq('id', participant.id)
      }

      setUploaded(true)
      toast.success('Preuve de paiement envoyée ! L\'organisateur va vérifier.')
    } catch {
      toast.error('Erreur lors de l\'envoi. Réessayez.')
    } finally {
      setUploading(false)
    }
  }

  if (loading) return <div className="text-center py-16 text-[var(--ink-500)]">Chargement...</div>
  if (!event || !participant) return <div className="text-center py-16 text-[var(--ink-500)]">Vous n&apos;êtes pas inscrit à cet événement.</div>

  return (
    <div className="page-shell py-8 pb-24 md:pb-8">
      <div className="mx-auto max-w-md">
        <div className="text-center mb-8">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[22px] bg-[linear-gradient(135deg,var(--brand),#ea9258)] shadow-[0_14px_28px_rgba(216,109,56,0.22)]">
            <span className="text-2xl">💳</span>
          </div>
          <h1 className="font-display text-[2rem] leading-none text-[var(--ink-950)]">Paiement</h1>
          <p className="mt-1 text-sm text-[var(--ink-500)]">{event.title}</p>
        </div>

        {uploaded || participant.payment_status === 'proof_uploaded' || participant.payment_status === 'confirmed' ? (
          <div className="surface-card rounded-[28px] p-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-[18px] bg-[rgba(34,197,94,0.12)]">
              <CheckCircle className="w-7 h-7 text-[#16a34a]" />
            </div>
            <h2 className="font-display text-[1.5rem] text-[var(--ink-950)] mb-2">
              {participant.payment_status === 'confirmed' ? 'Paiement confirmé !' : 'Preuve envoyée !'}
            </h2>
            <p className="text-sm text-[var(--ink-700)] leading-relaxed mb-6">
              {participant.payment_status === 'confirmed'
                ? 'Votre paiement a été validé par l\'organisateur.'
                : 'L\'organisateur va vérifier votre preuve de paiement sous 24h.'}
            </p>
            <Button onClick={() => router.push(`/events/${id}`)}>
              Retour à l&apos;événement
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Payment info */}
            <div className="surface-card rounded-[24px] p-5">
              <div className="flex justify-between items-center mb-3">
                <span className="text-sm font-semibold text-[var(--ink-700)]">Montant à payer</span>
                <span className="font-display text-[1.8rem] leading-none text-[var(--brand-dark)]">{event.price.toLocaleString()} <span className="text-base">DZD</span></span>
              </div>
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
                  <span className="text-xl">
                    {method === 'cash' ? '💵' : method === 'baridimob' ? '📱' : method === 'ccp' ? '🏦' : '🏛'}
                  </span>
                  <div>
                    <p className="font-medium text-sm text-[var(--ink-950)]">
                      {method === 'cash' ? 'Espèces à l\'arrivée' :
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
            {event.payment_methods?.some(m => m !== 'cash') && (
              <div className="surface-card rounded-[24px] p-5 space-y-4">
                <h3 className="font-semibold text-[var(--ink-950)]">Preuve de paiement</h3>
                <p className="text-sm text-[var(--ink-500)]">
                  Après avoir effectué le paiement, uploadez une capture d&apos;écran ou photo de la confirmation.
                </p>

                <label className={`flex flex-col items-center justify-center gap-3 p-6 border-2 border-dashed rounded-[18px] cursor-pointer transition-all ${
                  proofFile
                    ? 'border-[#22c55e] bg-[rgba(34,197,94,0.06)]'
                    : 'border-[var(--line)] hover:border-[var(--brand)] hover:bg-[rgba(216,109,56,0.04)]'
                }`}>
                  {proofFile ? (
                    <>
                      <CheckCircle className="w-8 h-8 text-[#16a34a]" />
                      <p className="text-sm font-medium text-[#16a34a]">{proofFile.name}</p>
                      <p className="text-xs text-[#16a34a]/70">{(proofFile.size / 1024 / 1024).toFixed(1)} MB</p>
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
                    accept="image/*,.pdf"
                    onChange={e => setProofFile(e.target.files?.[0] ?? null)}
                    className="hidden"
                  />
                </label>

                <Textarea
                  label="Notes (optionnel)"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Ex: Paiement effectué le 28/04/2025 à 14h30..."
                  rows={2}
                />

                <div className="flex gap-2 rounded-[14px] bg-[rgba(216,109,56,0.08)] p-3">
                  <AlertCircle className="w-4 h-4 text-[var(--brand)] flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-[var(--ink-700)]">
                    L&apos;organisateur vérifiera votre paiement sous 24h. Vous recevrez une notification de confirmation.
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
