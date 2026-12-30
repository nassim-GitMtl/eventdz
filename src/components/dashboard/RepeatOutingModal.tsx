'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { DateTimePicker } from '@/components/ui/DateTimePicker'
import { useAuth } from '@/hooks/useAuth'
import { algiersInputNow, fromAlgiersInput, toAlgiersInput } from '@/lib/algiers-time'
import { durationLabel, nextWeeklySlot } from '@/lib/event-draft'
import { errorMessage } from '@/lib/error-message'
import { scheduleEventAgain } from '@/services/events'
import type { Event } from '@/types'

/** "Nouvelle date": copy an outing (photos, programme included) to a new start time. */
export function RepeatOutingModal({ event, onClose }: { event: Event | null; onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  return (
    <Modal isOpen={!!event} onClose={() => { if (!busy) onClose() }} title="Nouvelle date" size="sm">
      {event && <RepeatForm key={event.id} event={event} busy={busy} setBusy={setBusy} onClose={onClose} />}
    </Modal>
  )
}

function RepeatForm({ event, busy, setBusy, onClose }: { event: Event; busy: boolean; setBusy: (value: boolean) => void; onClose: () => void }) {
  const router = useRouter()
  const { user } = useAuth()
  const [start, setStart] = useState(() => toAlgiersInput(nextWeeklySlot(event.start_date)))
  const [min] = useState(() => algiersInputNow())
  const submit = async () => {
    if (!user || busy) return
    if (!start || start < algiersInputNow()) { toast.error('Choisissez une date à venir.'); return }
    setBusy(true)
    try {
      const id = await scheduleEventAgain(event.id, user.id, fromAlgiersInput(start))
      toast.success('Brouillon créé. Vérifiez-le puis envoyez-le en modération.')
      router.push(`/events/create?edit=${id}`)
    } catch (error) { toast.error(errorMessage(error, 'Impossible de créer la nouvelle date.')) }
    finally { setBusy(false) }
  }
  return (
    <form onSubmit={submitEvent => { submitEvent.preventDefault(); void submit() }} className="space-y-4">
      <p className="text-sm leading-relaxed text-[var(--ink-700)]">
        « {event.title} » est copié avec ses photos, son programme, son lieu et ses tarifs. Vous pourrez tout vérifier avant de l’envoyer en modération.
      </p>
      <DateTimePicker label="Début (heure d’Algérie)" required min={min} value={start} onChange={setStart}
        hint={`Même durée que l’original : ${durationLabel(event.start_date, event.end_date)}`} />
      <div className="flex gap-2">
        <Button type="button" variant="outline" fullWidth disabled={busy} onClick={onClose}>Annuler</Button>
        <Button type="submit" fullWidth loading={busy}>Créer le brouillon</Button>
      </div>
    </form>
  )
}
