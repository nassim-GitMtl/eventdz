'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { blockMember, reportMessage } from '@/services/member-safety'

export interface SafetyTarget { memberId: string; name: string; messageId: string; excerpt: string }

const REASONS = ['Harcèlement ou menaces', 'Contenu offensant', 'Arnaque ou spam', 'Autre']

/** Report a message to the moderators, or stop seeing its author. */
export function MemberSafetyModal({ userId, target, onClose, onBlocked }: { userId: string; target: SafetyTarget; onClose: () => void; onBlocked: () => void }) {
  const [reason, setReason] = useState(REASONS[0])
  const [busy, setBusy] = useState<'report' | 'block' | null>(null)

  const run = async (kind: 'report' | 'block', action: () => Promise<void>, success: string, done: () => void) => {
    setBusy(kind)
    try { await action(); toast.success(success); done() }
    catch { toast.error('L’action n’a pas abouti. Réessayez.') }
    finally { setBusy(null) }
  }

  return <Modal isOpen onClose={onClose} title={target.name} size="sm">
    <div className="space-y-6 text-sm">
      <section className="space-y-3">
        <h3 className="font-semibold text-[var(--ink-950)]">Signaler ce message</h3>
        <p className="line-clamp-3 break-words text-[var(--ink-700)]">« {target.excerpt} »</p>
        <label className="block">Motif
          <select value={reason} onChange={event => setReason(event.target.value)} className="mt-2 block h-11 w-full rounded-xl border border-[var(--line-strong)] bg-white px-3">
            {REASONS.map(item => <option key={item}>{item}</option>)}
          </select>
        </label>
        <Button variant="outline" loading={busy === 'report'} disabled={!!busy} onClick={() => run('report', () => reportMessage(userId, target, reason), 'Signalement envoyé aux modérateurs', onClose)}>Envoyer le signalement</Button>
      </section>
      <section className="space-y-3 border-t border-[var(--line)] pt-5">
        <h3 className="font-semibold text-[var(--ink-950)]">Bloquer ce membre</h3>
        <p className="text-[var(--ink-700)]">Vous ne verrez plus ses messages et vous ne pourrez plus vous écrire en privé. Vous pourrez le débloquer depuis votre profil.</p>
        <Button variant="danger" loading={busy === 'block'} disabled={!!busy} onClick={() => run('block', () => blockMember(userId, target.memberId), 'Membre bloqué', onBlocked)}>Bloquer</Button>
      </section>
    </div>
  </Modal>
}
