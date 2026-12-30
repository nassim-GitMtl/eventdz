'use client'

import { ExternalLink, Mail, MessageCircle, Phone } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { participantStatusLabel } from '@/lib/participant-status'
import { normalizePhone, telLink, whatsappLink } from '@/lib/profile-contact'
import type { EventParticipant } from '@/types'

const pill = 'inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors'
const quiet = `${pill} border border-[var(--line)] bg-white text-[var(--ink-800)] hover:bg-[var(--bg-muted)]`

/** What an organizer needs to reach someone who asked to join their outing. */
export function ParticipantContactCard({ participant, onClose }: { participant: Omit<EventParticipant, 'event'> | null; onClose: () => void }) {
  const profile = participant?.profile
  const name = profile?.full_name?.trim() || 'Participant'
  const phone = normalizePhone(profile?.phone) ?? profile?.phone?.trim() ?? null
  const call = telLink(profile?.phone)
  const whatsapp = whatsappLink(profile?.phone)
  const status = participant ? participantStatusLabel(participant.status) : null
  const emergencyCall = telLink(participant?.emergency_contact_phone)

  return (
    <Modal isOpen={participant !== null} onClose={onClose} title="Fiche contact" size="md">
      {participant && (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <Avatar src={profile?.avatar_url} name={name} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold text-[var(--ink-950)]">{name}</p>
              {status && <Badge variant={status.tone}>{status.label}</Badge>}
            </div>
          </div>

          <div>
            <p className="text-xs text-[var(--ink-500)]">Téléphone</p>
            <p dir="ltr" className="text-start text-lg font-semibold tabular-nums text-[var(--ink-950)]">{phone ?? 'Pas de numéro'}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {call && (
              <a href={call} className={`${pill} bg-[var(--brand)] text-[var(--brand-ink)] hover:bg-[var(--brand-hover)]`}>
                <Phone className="h-4 w-4" aria-hidden="true" />Appeler
              </a>
            )}
            {whatsapp && (
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={quiet}>
                <MessageCircle className="h-4 w-4" aria-hidden="true" />WhatsApp
              </a>
            )}
            {profile?.email && (
              <a href={`mailto:${profile.email}`} className={quiet}>
                <Mail className="h-4 w-4" aria-hidden="true" />E-mail
              </a>
            )}
            {profile?.instagram && (
              <a href={profile.instagram} target="_blank" rel="noopener noreferrer" className={quiet}>
                Instagram<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
            {profile?.facebook && (
              <a href={profile.facebook} target="_blank" rel="noopener noreferrer" className={quiet}>
                Facebook<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>

          {(participant.emergency_contact_name || participant.notes) && (
            <dl className="space-y-3 border-t border-[var(--line)] pt-4 text-sm">
              {participant.emergency_contact_name && (
                <div>
                  <dt className="text-xs text-[var(--ink-500)]">Contact d’urgence</dt>
                  <dd className="text-[var(--ink-800)]">
                    {participant.emergency_contact_name}
                    {participant.emergency_contact_phone && <> · {emergencyCall
                      ? <a className="tabular-nums underline" href={emergencyCall}>{participant.emergency_contact_phone}</a>
                      : <span className="tabular-nums">{participant.emergency_contact_phone}</span>}</>}
                  </dd>
                </div>
              )}
              {participant.notes && (
                <div>
                  <dt className="text-xs text-[var(--ink-500)]">Message</dt>
                  <dd dir="auto" className="whitespace-pre-wrap break-words text-[var(--ink-800)] [overflow-wrap:anywhere]">{participant.notes}</dd>
                </div>
              )}
            </dl>
          )}
        </div>
      )}
    </Modal>
  )
}
