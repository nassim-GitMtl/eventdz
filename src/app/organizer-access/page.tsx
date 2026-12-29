'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Phone, ShieldCheck } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { createSupabaseClient } from '@/lib/supabase'
import { errorMessage } from '@/lib/error-message'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import type { OrganizerAccessRequest } from '@/types/database'

export default function OrganizerAccessPage() {
  const { user, profile, isOrganizer, loading: authLoading } = useAuth()
  const [request, setRequest] = useState<OrganizerAccessRequest | null>(null)
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (!user) return
    let active = true
    const load = async () => {
      setLoading(true)
      setLoadError('')
      try {
        const { data, error } = await createSupabaseClient().from('organizer_access_requests')
          .select('*').eq('user_id', user.id).maybeSingle()
        if (error) throw error
        if (active) {
          setRequest(data)
          setPhone(data?.phone ?? profile?.phone ?? '')
          setMessage(data?.message ?? '')
        }
      } catch (error) {
        if (active) setLoadError(errorMessage(error))
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [user, profile?.phone, retry])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (saving) return
    setError('')
    const normalizedPhone = phone.replace(/[\s().-]/g, '')
    if (!/^\+?[0-9]{8,15}$/.test(normalizedPhone)) {
      setError('Ajoutez un numéro de téléphone valide pour être contacté.')
      return
    }
    setSaving(true)
    try {
      const { data, error } = await createSupabaseClient().rpc('request_organizer_access', {
        contact_phone: normalizedPhone, request_message: message.trim(),
      })
      if (error) throw error
      setRequest(data)
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:py-16">
      <div className="rounded-[var(--radius-3xl)] border border-[var(--line)] bg-white p-6 sm:p-8">
        <ShieldCheck className="mb-4 h-8 w-8 text-[var(--brand-dark)]" aria-hidden="true" />
        <h1 className="section-title-lg">Devenir organisateur</h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--ink-700)]">
          La création d&apos;événements est réservée aux organisateurs approuvés.
          Présentez votre projet et laissez votre numéro : notre équipe vous contactera avant de décider.
        </p>
        {authLoading || loading ? <p className="mt-6" role="status">Chargement…</p> : isOrganizer ? (
          <div className="mt-6 space-y-4">
            <p role="status">Votre accès organisateur est activé.</p>
            <Link className="font-semibold text-[var(--brand-dark)] underline" href="/events/create">Créer un événement</Link>
          </div>
        ) : loadError ? (
          <div className="mt-6 space-y-3"><p role="alert">{loadError}</p><Button onClick={() => setRetry(value => value + 1)}>Réessayer</Button></div>
        ) : request?.status === 'pending' ? (
          <div className="mt-6 rounded-[var(--radius-xl)] bg-[var(--success-soft)] p-5" role="status">
            <h2 className="font-semibold">Demande envoyée</h2>
            <p className="mt-2 text-sm leading-relaxed">Notre équipe examinera votre demande et vous contactera au {request.phone}. Vous pourrez créer des événements après son approbation.</p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-5">
            {request?.status === 'rejected' && <div role="status" className="rounded-[var(--radius-xl)] bg-[var(--warning-soft)] p-4 text-sm">
              <p className="font-semibold">Votre demande n&apos;a pas été approuvée.</p>
              <p className="mt-2">{request.review_note}</p>
              <p className="mt-2">Vous pouvez envoyer une nouvelle demande avec plus de précisions.</p>
            </div>}
            <Input label="Téléphone de contact" type="tel" autoComplete="tel" required maxLength={30}
              value={phone} onChange={event => setPhone(event.target.value)} leftIcon={<Phone className="h-4 w-4" />}
              hint="Exemple : 0555 12 34 56 ou +213 555 12 34 56. Visible uniquement par vous et les administrateurs." />
            <Textarea label="Quels événements souhaitez-vous organiser ?" required minLength={10} maxLength={2000}
              value={message} onChange={event => setMessage(event.target.value)}
              hint="Décrivez vos activités, votre expérience et les lieux envisagés (10 à 2 000 caractères)." />
            {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
            <Button type="submit" fullWidth loading={saving}>Envoyer ma demande</Button>
            <p className="text-xs leading-relaxed text-[var(--ink-700)]">L&apos;envoi ne donne pas immédiatement accès à la création. Un administrateur doit vous contacter et approuver votre demande.</p>
          </form>
        )}
      </div>
    </div>
  )
}
