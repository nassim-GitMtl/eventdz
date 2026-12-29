'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { ExternalLink, Mail } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { VerifiedBadge } from '@/components/ui/Badge'
import { ModerationForm } from '@/components/admin/ModerationForm'
import { useAuth } from '@/hooks/useAuth'
import { createSupabaseClient } from '@/lib/supabase'
import { canCancelEvent, eventStatusLabel, moderationError } from '@/lib/admin-labels'
import { formatDate, formatPrice } from '@/lib/utils'
import { featureEvent } from '@/services/events'
import { reviewEvent } from '@/services/admin'
import type { Event } from '@/types'

type AdminOrganizer = { full_name?: string; username?: string; email?: string; is_verified?: boolean; avatar_url?: string | null }

const PAYMENT_LABELS: Record<string, string> = {
  cash: 'Espèces', bank_transfer: 'Virement bancaire', baridimob: 'BaridiMob', ccp: 'CCP', stripe: 'Carte bancaire', free: 'Gratuit',
}

const DOT: Record<string, string> = {
  'À examiner': 'bg-[var(--brand)]', Publiée: 'bg-[var(--success)]', Complète: 'bg-[var(--success)]', 'Inscriptions closes': 'bg-[var(--success)]',
  Terminée: 'bg-[var(--ink-500)]', Annulée: 'bg-[var(--danger)]', Refusée: 'bg-[var(--danger)]', Retirée: 'bg-[var(--ink-500)]', Brouillon: 'bg-[var(--line-strong)]',
}

export function EventStatus({ event, now }: { event: Event; now: number }) {
  const label = eventStatusLabel(event.status, event.end_date, now, event.rejection_reason)
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-800)]">
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${DOT[label] ?? 'bg-[var(--ink-500)]'}`} />
      {label}
    </span>
  )
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-[var(--ink-500)]">{label}</dt>
      <dd className="mt-0.5 text-sm text-[var(--ink-950)]">{children}</dd>
    </div>
  )
}

function Text({ title, value }: { title: string; value?: string | null }) {
  if (!value?.trim()) return null
  return (
    <section>
      <h4 className="mb-1 text-sm font-semibold text-[var(--ink-800)]">{title}</h4>
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink-700)]">{value.trim()}</p>
    </section>
  )
}

interface EventReviewPanelProps {
  event: Event | null
  onClose(): void
  onChanged(): void
}

/** Everything the organizer filled in, then the decision. */
export function EventReviewPanel({ event, onClose, onChanged }: EventReviewPanelProps) {
  const { user } = useAuth()
  const [mode, setMode] = useState<'reject' | 'cancel' | null>(null)
  const [busy, setBusy] = useState(false)
  // Captured when the panel opens: whether the outing is over decides what can be done.
  const [now] = useState(() => Date.now())

  const close = () => { setMode(null); onClose() }
  if (!event) return <Modal isOpen={false} onClose={close}>{null}</Modal>

  const organizer = (event.organizer ?? null) as AdminOrganizer | null
  const images = [...(event.images ?? [])].sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || a.order_index - b.order_index)
  const agenda = [...(event.agenda ?? [])].sort((a, b) => a.order_index - b.order_index)
  const place = [event.city?.name_fr, event.wilaya?.name_fr].filter((value, index, all) => value && all.indexOf(value) === index).join(', ')
  const underReview = event.status === 'pending_approval'
  const cancellable = canCancelEvent(event.status, event.end_date, now)
  const audience = [
    event.is_women_only && 'Femmes uniquement',
    event.is_family_friendly && 'Familles bienvenues',
    event.min_age != null && `À partir de ${event.min_age} ans`,
    event.max_age != null && `Jusqu’à ${event.max_age} ans`,
  ].filter(Boolean).join(' · ')

  const finish = (message: string) => { toast.success(message); setMode(null); onChanged(); onClose() }

  const publish = async () => {
    setBusy(true)
    try {
      await reviewEvent(event.id, 'publish')
      finish('Sortie publiée. L’organisateur est prévenu.')
    } catch (failure) {
      toast.error(moderationError(failure))
    } finally {
      setBusy(false)
    }
  }

  const toggleFeature = async () => {
    setBusy(true)
    try {
      await featureEvent(event.id, !event.is_featured)
      if (user) {
        await createSupabaseClient().from('admin_actions').insert({
          admin_id: user.id, action_type: 'feature_event', target_type: 'event', target_id: event.id,
          metadata: { featured: !event.is_featured, title: event.title },
        })
      }
      finish(event.is_featured ? 'Retirée de la une' : 'Mise à la une')
    } catch {
      toast.error('L’action n’a pas abouti. Réessayez.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal isOpen onClose={close} title="Examiner la sortie" size="xl">
      <div className="space-y-6">
        {images.length > 0 ? (
          <div className="-mx-5 flex snap-x gap-2 overflow-x-auto px-5 no-scrollbar">
            {images.map((image, index) => (
              <div key={image.id ?? image.url} className="relative h-40 w-64 shrink-0 snap-start overflow-hidden rounded-xl bg-[var(--bg-muted)]">
                <Image src={image.url} alt={index === 0 ? event.title : ''} fill sizes="256px" className="object-cover" />
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-xl bg-[var(--bg-muted)] px-4 py-3 text-sm text-[var(--ink-700)]">Aucune photo.</p>
        )}

        <header className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <EventStatus event={event} now={now} />
            {event.category?.name_fr && <span className="text-xs text-[var(--ink-500)]">{event.category.name_fr}</span>}
            {event.is_featured && <span className="text-xs text-[var(--brand-dark)]">À la une</span>}
          </div>
          <h3 className="font-display text-2xl leading-tight text-[var(--ink-950)]">{event.title}</h3>
          <p className="text-xs text-[var(--ink-500)]">Proposée le {formatDate(event.created_at, 'fr', 'd MMMM yyyy à HH:mm')}</p>
        </header>

        {event.status === 'archived' && event.rejection_reason && (
          <p className="rounded-[var(--radius-md)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]">Motif du refus : {event.rejection_reason}</p>
        )}

        {organizer && (
          <div className="flex items-center gap-3 rounded-xl border border-[var(--line)] p-3">
            {organizer.avatar_url
              ? <Image src={organizer.avatar_url} width={40} height={40} alt="" className="h-10 w-10 rounded-full object-cover" />
              : <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-muted)] text-sm font-semibold text-[var(--ink-800)]">{organizer.full_name?.[0] ?? '?'}</span>}
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-[var(--ink-950)]">{organizer.full_name ?? 'Organisateur'}{organizer.is_verified && <VerifiedBadge />}</p>
              {organizer.email && <a href={`mailto:${organizer.email}`} className="flex items-center gap-1 truncate text-xs text-[var(--ink-700)] hover:text-[var(--brand-dark)]"><Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{organizer.email}</a>}
            </div>
            {organizer.username && <Link href={`/profile/${organizer.username}`} target="_blank" className="shrink-0 text-xs font-semibold text-[var(--brand-dark)]">Voir le profil</Link>}
          </div>
        )}

        <dl className="grid gap-4 sm:grid-cols-2">
          <Fact label="Date">
            {formatDate(event.start_date, 'fr', 'EEEE d MMMM · HH:mm')}
            <span className="block text-xs text-[var(--ink-700)]">Fin : {formatDate(event.end_date, 'fr', 'EEEE d MMMM · HH:mm')}</span>
          </Fact>
          <Fact label="Lieu">
            {event.is_online ? 'En ligne' : event.meeting_point || place || 'Non précisé'}
            {!event.is_online && event.address && <span className="block text-xs text-[var(--ink-700)]">{event.address}</span>}
            {!event.is_online && place && event.meeting_point && <span className="block text-xs text-[var(--ink-700)]">{place}</span>}
            {event.maps_link && <a href={event.maps_link} target="_blank" rel="noopener noreferrer" className="block text-xs font-semibold text-[var(--brand-dark)]">Ouvrir la carte</a>}
            {event.is_online && event.online_link && <span className="block break-all text-xs text-[var(--ink-700)]">{event.online_link}</span>}
          </Fact>
          <Fact label="Prix">
            {event.pricing_type === 'free' ? 'Gratuit' : formatPrice(event.price, 'DZD', 'fr')}
            {event.pricing_type !== 'free' && (event.deposit_amount ?? 0) > 0 && <span className="block text-xs text-[var(--ink-700)]">Acompte : {formatPrice(event.deposit_amount ?? 0, 'DZD', 'fr')}</span>}
          </Fact>
          {event.pricing_type !== 'free' && (
            <Fact label="Paiement">
              {(event.payment_methods ?? []).map(method => PAYMENT_LABELS[method] ?? method).join(', ') || 'Non précisé'}
              {event.payment_deadline_hours != null && <span className="block text-xs text-[var(--ink-700)]">À régler {event.payment_deadline_hours} h avant le départ</span>}
            </Fact>
          )}
          <Fact label="Places">
            <span className="tabular-nums">{event.max_participants != null ? `${event.current_participants} / ${event.max_participants}` : `${event.current_participants} inscrits · sans limite`}</span>
            <span className="block text-xs text-[var(--ink-700)]">
              {[event.requires_approval ? 'Validation par l’organisateur' : 'Inscription directe', event.waitlist_enabled && 'Liste d’attente'].filter(Boolean).join(' · ')}
            </span>
          </Fact>
          {audience && <Fact label="Public">{audience}</Fact>}
        </dl>

        <div className="space-y-4">
          <Text title="Description" value={event.description} />
          <Text title="À apporter" value={event.what_to_bring} />
          <Text title="Inclus" value={event.whats_included} />
          <Text title="Règles" value={event.rules} />
          <Text title="Consignes de sécurité" value={event.safety_notes} />
          <Text title="Conditions d’annulation" value={event.cancellation_policy} />
          <Text title="Instructions de paiement" value={event.payment_instructions} />
          {agenda.length > 0 && (
            <section>
              <h4 className="mb-1 text-sm font-semibold text-[var(--ink-800)]">Programme</h4>
              <ol className="space-y-1 text-sm text-[var(--ink-700)]">
                {agenda.map(item => <li key={item.id} className="flex gap-3"><span className="w-12 shrink-0 tabular-nums text-[var(--ink-500)]">{(item.time ?? item.start_time ?? '').slice(0, 5)}</span><span>{item.title}</span></li>)}
              </ol>
            </section>
          )}
        </div>

        <div className="border-t border-[var(--line)] pt-4">
          {mode ? (
            <ModerationForm mode={mode} event={event} onBack={() => setMode(null)}
              onDone={() => finish(mode === 'reject' ? 'Sortie refusée. L’organisateur a reçu le motif.' : 'Sortie annulée. Les inscrits et l’organisateur sont prévenus.')} />
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {underReview && <Button onClick={publish} loading={busy}>Publier</Button>}
              {underReview && <Button variant="outline" onClick={() => setMode('reject')} disabled={busy}>Refuser</Button>}
              {cancellable && <Button variant="outline" onClick={() => setMode('cancel')} disabled={busy}>Annuler la sortie</Button>}
              {event.status === 'published' && (
                <Button variant="ghost" onClick={toggleFeature} disabled={busy}>{event.is_featured ? 'Retirer de la une' : 'Mettre à la une'}</Button>
              )}
              <a href={`/events/${event.id}`} target="_blank" rel="noopener noreferrer"
                className="ms-auto inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-dark)]">
                Voir la page <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
