'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Bus, MessageCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { RollCall } from '@/components/dashboard/RollCall'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { createSupabaseClient } from '@/lib/supabase'
import type { Event } from '@/types'
import type { Database } from '@/types/database'

type Seat = Database['public']['Functions']['my_bus_assignments']['Returns'][number]

export function MyBusChecklist({ event, userId }: { event: Event; userId: string }) {
  const [seats, setSeats] = useState<Seat[]>([])
  const [contact, setContact] = useState<Seat | null>(null)
  const [failed, setFailed] = useState(false)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [thread, setThread] = useState<string | null>(null)
  const request = useRef(0)
  const load = useCallback(async () => {
    const version = ++request.current
    try {
      const { data, error } = await createSupabaseClient().rpc('my_bus_assignments', { target_event: event.id })
      if (version !== request.current) return
      if (error) throw error
      setFailed(false)
      setSeats(data ?? [])
    } catch {
      if (version === request.current) setFailed(true)
    }
  }, [event.id])

  useEffect(() => {
    void load()
    const refresh = () => { if (document.visibilityState === 'visible' && navigator.onLine) void load() }
    const timer = setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      request.current++
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [load])

  const own = seats.find(s => s.isLead)
  const buses = [...new Map(seats.filter(s => s.busId).map(s => [s.busId, s])).values()]
  const changed = contact && !seats.some(s => s.busId === contact.busId && s.leadId === contact.leadId)

  async function send() {
    if (!contact?.busId || !contact.leadId || !draft.trim() || sending || changed) return
    setSending(true)
    try {
      const { data, error } = await createSupabaseClient().rpc('message_bus_lead', {
        target_event: event.id, target_bus: contact.busId, expected_lead: contact.leadId, body_text: draft.trim(),
      })
      if (error?.code === '42501') {
        toast.error('Affectation modifiée. Message non envoyé.')
        void load()
        return
      }
      if (error || !data) throw error
      setThread(data)
      setDraft('')
      toast.success('Message envoyé')
    } catch {
      toast.error('Message non envoyé. Réessayez dans un instant.')
    } finally { setSending(false) }
  }

  if (!seats.length && !failed && !contact) return null
  return <section aria-label="Transport" className="mt-4 space-y-3 text-start text-sm">
    {failed && <p role="status" className="rounded-lg bg-amber-50 p-3 text-amber-900">
      {seats.length ? 'Affectations à vérifier, actualisation impossible.' : 'Informations de transport indisponibles.'}{' '}
      <button type="button" className="font-semibold underline" onClick={() => void load()}>Réessayer</button>
    </p>}
    {!!seats.length && <div className="divide-y divide-[var(--line)] rounded-2xl border border-[var(--line)]">
      <h3 className="flex items-center gap-2 px-4 py-3 font-semibold"><Bus size={18} />{seats.length > 1 ? 'Bus de votre groupe' : 'Votre bus'}</h3>
      <dl className="space-y-3 px-4 py-3">
        {seats.map(s => <div key={s.position} className="flex items-start justify-between gap-3">
          <dt className="min-w-0 flex-1 break-words">{s.position === 1 ? 'Vous' : s.name}</dt>
          <dd className={s.busId ? 'max-w-[55%] break-words text-end font-semibold text-[var(--forest)]' : 'text-amber-800'}>{s.busName ?? 'En attente'}</dd>
        </div>)}
      </dl>
      {buses.map(s => <div key={s.busId} className="space-y-2 px-4 py-3">
        <p className="break-words font-semibold">{s.busName}</p>
        <p className="break-words">{s.isLead ? 'Vous êtes co-organisateur de ce bus.' : s.leadName ? 'Co-organisateur · ' + s.leadName : 'Co-organisateur à désigner'}</p>
        {s.leadId && !s.isLead && <Button type="button" fullWidth variant="outline" onClick={() => {
          setContact(s); setDraft(''); setThread(null)
        }}><MessageCircle size={17} />Contacter le co-organisateur</Button>}
      </div>)}
    </div>}
    {own?.busId && own.busName && <RollCall key={own.busId} event={event} delegate={{ id: own.busId, name: own.busName, userId }} rows={[]} />}
    <Modal isOpen={!!contact} title={contact?.busName ?? 'Message privé'} onClose={() => { if (!sending) setContact(null) }} showClose={!sending}>
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); void send() }}>
        <Textarea label={`Message privé à ${contact?.leadName ?? ''}`} rows={4} maxLength={4000}
          value={draft} onChange={e => setDraft(e.target.value)} disabled={sending} placeholder="Écrivez votre message…" />
        {changed && <p role="alert">L’affectation a changé. Fermez ce message et vérifiez votre bus.</p>}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={sending} disabled={!draft.trim() || !!changed}>Envoyer</Button>
          {thread && <Link href={`/messages?chat=${thread}`} className="font-semibold underline">Voir la conversation</Link>}
        </div>
      </form>
    </Modal>
  </section>
}
