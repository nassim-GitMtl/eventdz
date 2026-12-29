'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Input'
import { MODERATION_REASON_MAX, moderationError } from '@/lib/admin-labels'
import { countActiveParticipants, reviewEvent } from '@/services/admin'
import type { Event } from '@/types'

interface ModerationFormProps {
  mode: 'reject' | 'cancel'
  event: Event
  onBack(): void
  onDone(status: string): void
}

const COPY = {
  reject: {
    title: 'Refuser la sortie',
    label: 'Motif envoyé à l’organisateur',
    hint: 'Dites ce qu’il faut corriger pour que la sortie puisse être publiée.',
    confirm: 'Refuser la sortie',
  },
  cancel: {
    title: 'Annuler la sortie',
    label: 'Motif envoyé aux participants et à l’organisateur',
    hint: 'Le message indiquera que l’annulation vient de l’équipe EventDZ.',
    confirm: 'Annuler la sortie',
  },
}

/** Refusing or cancelling always takes a reason, and cancelling says who will be told. */
export function ModerationForm({ mode, event, onBack, onDone }: ModerationFormProps) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [told, setTold] = useState<number | null>(null)
  const copy = COPY[mode]
  const form = useRef<HTMLElement>(null)

  // The form opens at the bottom of a long panel: bring it into view, ready to type.
  useEffect(() => {
    form.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    form.current?.querySelector<HTMLTextAreaElement>('textarea')?.focus({ preventScroll: true })
  }, [mode])

  useEffect(() => {
    if (mode !== 'cancel') return
    let active = true
    countActiveParticipants(event.id)
      .then(count => { if (active) setTold(count) })
      .catch(() => { if (active) setTold(-1) })
    return () => { active = false }
  }, [mode, event.id])

  const submit = async () => {
    if (!reason.trim()) { setError('Indiquez un motif.'); return }
    setBusy(true)
    setError('')
    try {
      onDone(await reviewEvent(event.id, mode, reason.trim()))
    } catch (failure) {
      setError(moderationError(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section ref={form} aria-labelledby="moderation-title" className="space-y-4">
      <h3 id="moderation-title" className="font-display text-xl text-[var(--ink-950)]">{copy.title}</h3>
      {mode === 'cancel' && (
        <p role="status" className="rounded-xl bg-[var(--bg-muted)] px-4 py-3 text-sm text-[var(--ink-800)]">
          {told == null ? 'Calcul des personnes à prévenir…'
            : told < 0 ? 'Impossible de compter les inscrits. Les participants seront tout de même prévenus.'
            : told === 0 ? 'Aucun participant inscrit. L’organisateur sera prévenu.'
            : `${told} personne${told > 1 ? 's' : ''} inscrite${told > 1 ? 's' : ''} ${told > 1 ? 'seront prévenues' : 'sera prévenue'}, ainsi que l’organisateur.`}
        </p>
      )}
      <Textarea
        label={copy.label}
        hint={copy.hint}
        value={reason}
        maxLength={MODERATION_REASON_MAX}
        rows={4}
        onChange={e => setReason(e.target.value)}
      />
      <p className="text-end text-xs tabular-nums text-[var(--ink-500)]">{reason.length} / {MODERATION_REASON_MAX}</p>
      {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onBack} disabled={busy}>Retour</Button>
        <Button variant="danger" onClick={submit} loading={busy} disabled={!reason.trim()}>{copy.confirm}</Button>
      </div>
    </section>
  )
}
