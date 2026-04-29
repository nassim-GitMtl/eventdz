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
  const { id } = useParams<{ id: string }>()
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

  if (loading) return <div className="text-center py-16">Chargement...</div>
  if (!event || !participant) return <div className="text-center py-16 text-gray-500">Vous n&apos;êtes pas inscrit à cet événement.</div>

  return (
    <div className="max-w-md mx-auto px-4 py-8">
      <div className="text-center mb-8">
        <span className="text-4xl">💳</span>
        <h1 className="text-xl font-bold text-gray-900 mt-3">Paiement</h1>
        <p className="text-gray-500 text-sm mt-1">{event.title}</p>
      </div>

      {uploaded || participant.payment_status === 'proof_uploaded' || participant.payment_status === 'confirmed' ? (
        <div className="bg-green-50 border border-green-200 rounded-2xl p-6 text-center">
          <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
          <h2 className="font-bold text-green-800 mb-2">
            {participant.payment_status === 'confirmed' ? 'Paiement confirmé !' : 'Preuve envoyée !'}
          </h2>
          <p className="text-green-700 text-sm">
            {participant.payment_status === 'confirmed'
              ? 'Votre paiement a été validé par l\'organisateur.'
              : 'L\'organisateur va vérifier votre preuve de paiement sous 24h.'}
          </p>
          <Button className="mt-4" onClick={() => router.push(`/events/${id}`)}>
            Retour à l&apos;événement
          </Button>
        </div>
      ) : (
        <>
          {/* Payment info */}
          <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4 mb-6">
            <div className="flex justify-between items-center mb-3">
              <span className="text-gray-700 font-medium">Montant à payer</span>
              <span className="text-2xl font-bold text-orange-600">{event.price.toLocaleString()} DZD</span>
            </div>
            {event.payment_instructions && (
              <div className="bg-white rounded-xl p-3 mt-3">
                <p className="text-sm font-medium text-gray-900 mb-1">📋 Instructions de paiement</p>
                <p className="text-sm text-gray-600 whitespace-pre-wrap">{event.payment_instructions}</p>
              </div>
            )}
          </div>

          {/* Payment methods */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4 mb-6">
            <h3 className="font-bold text-gray-900">Méthodes acceptées</h3>
            {event.payment_methods?.map(method => (
              <div key={method} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                <span className="text-2xl">
                  {method === 'cash' ? '💵' : method === 'baridimob' ? '📱' : method === 'ccp' ? '🏦' : '🏛'}
                </span>
                <div>
                  <p className="font-medium text-sm text-gray-900">
                    {method === 'cash' ? 'Espèces à l\'arrivée' :
                     method === 'baridimob' ? 'BaridiMob / CCP' :
                     method === 'ccp' ? 'Compte CCP' : 'Virement bancaire'}
                  </p>
                  {method === 'baridimob' && (
                    <p className="text-xs text-gray-500">Effectuez le paiement puis uploadez la capture</p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Upload proof */}
          {event.payment_methods?.some(m => m !== 'cash') && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
              <h3 className="font-bold text-gray-900">📸 Uploader la preuve de paiement</h3>
              <p className="text-sm text-gray-500">
                Après avoir effectué le paiement, uploadez une capture d&apos;écran ou photo de la confirmation.
              </p>

              <label className={`flex flex-col items-center justify-center gap-3 p-6 border-2 border-dashed rounded-xl cursor-pointer transition-all ${
                proofFile ? 'border-green-400 bg-green-50' : 'border-gray-300 hover:border-orange-400 hover:bg-orange-50'
              }`}>
                {proofFile ? (
                  <>
                    <CheckCircle className="w-8 h-8 text-green-500" />
                    <p className="text-sm font-medium text-green-700">{proofFile.name}</p>
                    <p className="text-xs text-green-600">{(proofFile.size / 1024 / 1024).toFixed(1)} MB</p>
                  </>
                ) : (
                  <>
                    <Upload className="w-8 h-8 text-gray-400" />
                    <p className="text-sm font-medium text-gray-700">Cliquez pour choisir un fichier</p>
                    <p className="text-xs text-gray-400">PNG, JPG, PDF — max 10MB</p>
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

              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-amber-700">
                  L&apos;organisateur vérifiera votre paiement sous 24h. Vous recevrez une notification de confirmation.
                </p>
              </div>

              <Button
                fullWidth
                onClick={handleUploadProof}
                disabled={!proofFile}
                loading={uploading}
              >
                📤 Envoyer la preuve
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
