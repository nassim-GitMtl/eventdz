export type NotificationData = Record<string, unknown>

const clip = (value: unknown, length = 220) => typeof value === 'string' && value.trim() ? value.trim().slice(0, length) : ''

/** French title and body for each notification the app writes from the browser. */
export function notificationCopy(type: string, data: NotificationData): { title: string; body: string } {
  const event = clip(data.event_title, 120)
  const reason = clip(data.reason)
  switch (type) {
    case 'join_request_approved': return { title: 'Demande acceptée', body: event ? `Votre demande pour « ${event} » a été acceptée.` : 'Votre demande a été acceptée.' }
    case 'join_request_rejected': return { title: 'Demande refusée', body: [event ? `Votre demande pour « ${event} » a été refusée.` : 'Votre demande a été refusée.', reason && `Motif : ${reason}`].filter(Boolean).join('\n') }
    case 'organizer_announcement': return { title: clip(data.title, 120) || 'Annonce de l’organisateur', body: [event && `${event} ·`, clip(data.content, 400)].filter(Boolean).join(' ') }
    case 'urgent_announcement': return { title: `Urgent · ${clip(data.title, 110) || 'Message de l’organisateur'}`, body: [event && `${event} ·`, clip(data.content, 400)].filter(Boolean).join(' ') }
    case 'event_cancelled': return { title: 'Événement annulé', body: event ? `L’événement « ${event} » a été annulé.` : 'Un événement a été annulé.' }
    case 'event_approved': return { title: 'Événement publié', body: event ? `« ${event} » est maintenant visible sur EventDZ.` : 'Votre événement est maintenant visible sur EventDZ.' }
    case 'organizer_access_reviewed': return { title: 'Demande organisateur refusée', body: reason ? `Motif : ${reason}` : 'Consultez le suivi de votre demande pour connaître le motif.' }
    case 'admin_warning': return { title: 'Message de l’équipe EventDZ', body: reason || 'Un administrateur vous a envoyé un avertissement.' }
    case 'review_request': return { title: 'Donnez votre avis', body: event ? `Comment s’est passé « ${event} » ?` : 'Comment s’est passée votre sortie ?' }
    default: return { title: 'Notification', body: '' }
  }
}

/** For notifications that follow a completed action: report delivery instead of failing the action. */
export const notifiedOk = (sending: Promise<unknown>) => sending.then(() => true, () => false)
