'use client'

import { useEffect, useState } from 'react'
import { createSupabaseClient } from '@/lib/supabase'
import { errorMessage } from '@/lib/error-message'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Input'
import type { OrganizerAccessRequest } from '@/types/database'

export function OrganizerAccessRequests() {
  const [requests, setRequests] = useState<OrganizerAccessRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [contacted, setContacted] = useState(false)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const { data, error } = await createSupabaseClient().from('organizer_access_requests')
          .select('*').eq('status', 'pending').order('created_at', { ascending: true })
        if (error) throw error
        if (active) setRequests(data ?? [])
      } catch (error) {
        if (active) setError(errorMessage(error))
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [retry])

  const review = async (approve: boolean) => {
    if (!selected || saving) return
    if (!approve && !note.trim()) { setError('Précisez le motif du refus.'); return }
    setSaving(true)
    setError('')
    try {
      const { error } = await createSupabaseClient().rpc('review_organizer_access', {
        request_id: selected, approve, contacted, note: note.trim(),
      })
      if (error) throw error
      setRequests(current => current.filter(request => request.id !== selected))
      setSelected(null)
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="space-y-4" aria-labelledby="organizer-requests-title">
      <div className="flex items-center justify-between gap-3">
        <h3 id="organizer-requests-title" className="font-display text-xl">Demandes d&apos;accès organisateur</h3>
        <Button size="sm" variant="outline" disabled={loading || saving} onClick={() => setRetry(value => value + 1)}>Actualiser</Button>
      </div>
      <p className="text-sm text-[var(--ink-700)]">Contactez chaque candidat avant d&apos;approuver. Cette approbation donne accès à la création, pas au statut vérifié.</p>
      {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
      {loading ? <p role="status">Chargement…</p> : !requests.length ? <p>Aucune demande en attente.</p> : requests.map(request => (
        <article key={request.id} className="space-y-3 rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-5">
          <h4 className="font-semibold">{request.full_name}</h4>
          <a className="text-[var(--brand-dark)] underline" href={`tel:${request.phone}`}>{request.phone}</a>
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{request.message}</p>
          <p className="text-xs text-[var(--ink-700)]">Reçue le {new Date(request.updated_at).toLocaleDateString('fr-FR', { timeZone: 'Africa/Algiers' })}</p>
          {selected === request.id ? <div className="space-y-4 border-t border-[var(--line)] pt-4">
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" checked={contacted} disabled={saving} onChange={event => setContacted(event.target.checked)} className="mt-1" />
              J&apos;ai contacté ce candidat et échangé avec lui avant approbation.
            </label>
            <Textarea label="Message au candidat (obligatoire en cas de refus)" value={note} maxLength={2000} disabled={saving} onChange={event => setNote(event.target.value)} />
            <div className="flex flex-wrap gap-2">
              <Button disabled={!contacted || saving} loading={saving} onClick={() => review(true)}>Approuver l&apos;accès</Button>
              <Button variant="danger" disabled={saving || !note.trim()} onClick={() => review(false)}>Refuser</Button>
              <Button variant="ghost" disabled={saving} onClick={() => setSelected(null)}>Annuler</Button>
            </div>
          </div> : <Button size="sm" variant="outline" disabled={saving} onClick={() => { setSelected(request.id); setContacted(false); setNote(''); setError('') }}>Examiner la demande</Button>}
        </article>
      ))}
    </section>
  )
}
