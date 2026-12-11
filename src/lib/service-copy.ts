// Shared operational wording. Do not add metrics or guarantees without a real source.
export const serviceCopy = {
  organizerAccess: 'Un numéro de téléphone est requis pour demander un accès organisateur. Un administrateur vous contacte avant de décider.',
  eventModeration: 'Les événements soumis passent par une modération avant publication.',
  payment: 'Suivez les instructions de paiement de l’organisateur. Une preuve peut être demandée et doit être vérifiée par celui-ci.',
  refunds: 'Consultez la politique d’annulation de l’événement et contactez son organisateur pour une demande de remboursement. Aucun remboursement automatique n’est garanti par EventDZ.',
  privacy: 'Les demandes d’accès organisateur sont privées. Certaines coordonnées de participation sont accessibles à l’organisateur de l’événement.',
  support: 'Aucun délai de réponse n’est garanti. EventDZ n’est pas un service d’urgence.',
} as const

const configuredEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim()
export const supportEmail = configuredEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuredEmail)
  ? configuredEmail : null
