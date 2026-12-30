'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { getBlockedMembers, unblockMember } from '@/services/member-safety'

const CONFIRMATION = 'SUPPRIMER'

/** Blocked members and account deletion, at the bottom of the member's own profile. */
export function AccountSafety({ userId, organizer }: { userId: string; organizer: boolean }) {
  const { signOut } = useAuth()
  const [blocked, setBlocked] = useState<{ id: string; name: string }[]>([])
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    getBlockedMembers(userId).then(rows => { if (active) setBlocked(rows) }, () => { if (active) toast.error('Impossible de charger les membres bloqués.') })
    return () => { active = false }
  }, [userId])

  const unblock = async (id: string) => {
    try {
      await unblockMember(userId, id)
      setBlocked(rows => rows.filter(row => row.id !== id))
      toast.success('Membre débloqué')
    } catch { toast.error('L’action n’a pas abouti. Réessayez.') }
  }

  const remove = async () => {
    setBusy(true)
    try {
      const response = await fetch('/api/account/delete', { method: 'POST' })
      if (!response.ok) {
        const { error } = await response.json().catch(() => ({ error: '' }))
        toast.error(error === 'admin'
          ? 'Un compte administrateur ne peut pas être supprimé ici. Faites d’abord retirer votre rôle par un autre administrateur.'
          : 'Votre compte n’a pas été supprimé. Réessayez.')
        setBusy(false)
        return
      }
    } catch {
      toast.error('Connexion interrompue. Rechargez la page pour vérifier si votre compte a été supprimé.')
      setBusy(false)
      return
    }
    // The account no longer exists: only this device's session is left to clear.
    await signOut().catch(() => {})
    window.location.replace('/')
  }

  return <section aria-labelledby="account-title" className="mt-8 space-y-4 rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-5">
    <h2 id="account-title" className="text-sm font-semibold text-[var(--ink-950)]">Compte</h2>
    {!!blocked.length && <div>
      <h3 className="text-sm text-[var(--ink-700)]">Membres bloqués</h3>
      <ul className="mt-2 divide-y divide-[var(--line)]">
        {blocked.map(member => <li key={member.id} className="flex items-center justify-between gap-3 py-2 text-sm">
          <span className="truncate font-semibold">{member.name}</span>
          <Button size="sm" variant="outline" onClick={() => unblock(member.id)}>Débloquer</Button>
        </li>)}
      </ul>
    </div>}
    <Button variant="ghost" className="text-[var(--danger)]" onClick={() => { setTyped(''); setOpen(true) }}>Supprimer mon compte</Button>

    <Modal isOpen={open} onClose={() => { if (!busy) setOpen(false) }} title="Supprimer mon compte" size="sm">
      <form className="space-y-4 text-sm text-[var(--ink-700)]" onSubmit={event => { event.preventDefault(); if (typed.trim().toUpperCase() === CONFIRMATION) void remove() }}>
        <p>Cette action est définitive. Votre profil, vos inscriptions, vos messages, vos photos et vos justificatifs de paiement seront effacés.</p>
        <p>Vos participations à venir seront annulées, sans remboursement automatique. Contactez d’abord les organisateurs concernés.</p>
        {organizer && <p className="font-semibold text-[var(--ink-950)]">Vos sorties seront supprimées. Celles à venir seront annulées et leurs participants prévenus. L’historique des paiements et votre abonnement seront perdus : remboursez d’abord les participants.</p>}
        <Input label={`Tapez ${CONFIRMATION} pour confirmer`} value={typed} onChange={event => setTyped(event.target.value)} autoComplete="off" autoCapitalize="characters" />
        <div className="flex justify-end gap-3">
          <Button type="button" variant="ghost" disabled={busy} onClick={() => setOpen(false)}>Annuler</Button>
          <Button type="submit" variant="danger" loading={busy} disabled={typed.trim().toUpperCase() !== CONFIRMATION}>Supprimer</Button>
        </div>
      </form>
    </Modal>
  </section>
}
