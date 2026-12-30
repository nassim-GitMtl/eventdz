'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { confirmPayment, rejectPayment } from '@/services/events'
import { getPaymentProofUrl } from '@/services/payments'
import { paymentErrorMessage } from '@/lib/payment-balance'

/** Open the member's proof (private link, five minutes) and confirm or refuse it. */
export function ProofReviewModal({ participantId, onClose, onDone }: { participantId: string | null; onClose: () => void; onDone: () => void }) {
  return (
    <Modal isOpen={!!participantId} onClose={onClose} title="Vérifier le paiement" size="md">
      {participantId && <ProofReview key={participantId} participantId={participantId} onClose={onClose} onDone={onDone} />}
    </Modal>
  )
}

function ProofReview({ participantId, onClose, onDone }: { participantId: string; onClose: () => void; onDone: () => void }) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    getPaymentProofUrl(participantId)
      .then(link => { if (active) setUrl(link) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [participantId])

  const review = async (accepted: boolean) => {
    if (busy) return
    setBusy(true)
    try {
      await (accepted ? confirmPayment(participantId) : rejectPayment(participantId))
      toast.success(accepted ? 'Paiement confirmé' : 'Preuve refusée')
      onDone()
      onClose()
    } catch (error) { toast.error(paymentErrorMessage(error)) }
    finally { setBusy(false) }
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-[var(--ink-700)]">Comparez le justificatif avec le paiement reçu avant de confirmer. Le lien privé expire après cinq minutes.</p>
      {failed ? <p role="alert" className="text-sm text-[var(--danger)]">Impossible de charger la preuve de paiement.</p>
        : url ? <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex font-semibold text-[var(--brand-dark)] underline">Ouvrir le justificatif</a>
        : <p className="text-sm text-[var(--ink-500)]">Chargement…</p>}
      <div className="flex flex-wrap gap-3">
        <Button variant="outline" disabled={busy} onClick={() => review(false)}>Refuser la preuve</Button>
        <Button loading={busy} disabled={busy} onClick={() => review(true)}>Confirmer le paiement</Button>
      </div>
    </div>
  )
}
