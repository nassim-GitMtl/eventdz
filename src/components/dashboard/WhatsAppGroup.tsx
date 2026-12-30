'use client'

import { useState } from 'react'
import { MessageCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { normalizePhone } from '@/lib/profile-contact'
import { contactCards, groupLink, uniqueContacts } from '@/lib/whatsapp-group'
import { createSupabaseClient } from '@/lib/supabase'
import type { OrganizerRegistration } from '@/types'

export function WhatsAppGroup({ rows, title }: { rows: OrganizerRegistration[]; title: string }) {
  const [open, setOpen] = useState(false)
  const [excluded, setExcluded] = useState<string[]>([])
  const [invite, setInvite] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState<string[]>([])
  const link = groupLink(invite)
  const contacts = rows.map(row => {
    const number = normalizePhone(row.profile?.phone)
    return { id: row.id, name: row.profile?.full_name || 'Participant', phone: number ? '+213' + number.slice(1) : '' }
  })
  const selected = contacts.filter(c => !excluded.includes(c.id))
  const numbers = uniqueContacts(selected)
  const targets = selected.filter(c => !sent.includes(c.id))
  const message = `Rejoignez le groupe WhatsApp de « ${title} » :\n${link}`

  async function exportContacts() {
    const file = new File([contactCards(numbers)], 'EventDZ.vcf', { type: 'text/vcard' })
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] })
      } else {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(file)
        a.download = file.name
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 30000)
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) toast.error('Export impossible. Essayez de copier les numéros.')
    }
  }

  async function send() {
    if (!link || busy || !targets.length || !confirm(`Envoyer le lien du groupe à ${targets.length} personne(s) par message privé Event DZ ?`)) return
    setBusy(true)
    let failures = 0
    try {
      for (const contact of targets) {
        try {
          const { error } = await createSupabaseClient().rpc('message_participant', { registration: contact.id, body_text: message })
          if (error) throw error
          setSent(previous => [...previous, contact.id])
        } catch { failures++ }
      }
      if (failures) toast.error(`${failures} invitation(s) non envoyée(s). Réessayez pour ces personnes.`)
      else toast.success('Invitations envoyées sur Event DZ')
    } finally { setBusy(false) }
  }

  return <>
    <Button variant="outline" fullWidth onClick={() => setOpen(true)}><MessageCircle size={18} /> Groupe WhatsApp</Button>
    <Modal isOpen={open} onClose={() => { if (!busy) setOpen(false) }} showClose={!busy} title="Groupe WhatsApp">
      <div className="space-y-4 text-sm">
        <p>Importez les contacts dans votre téléphone, puis choisissez « Nouveau groupe » dans WhatsApp. Vous pouvez aussi inviter les participants avec un lien.</p>
        <fieldset disabled={busy} className="space-y-3">
          <label className="flex items-center gap-3 font-semibold">
            <input type="checkbox" checked={selected.length === contacts.length} onChange={e => setExcluded(e.target.checked ? [] : contacts.map(c => c.id))} />
            Tout sélectionner · {selected.length} / {contacts.length}
          </label>
          <div className="max-h-48 divide-y divide-slate-100 overflow-auto">
            {contacts.map(c => <label key={c.id} className="flex min-h-12 items-center gap-3">
              <input type="checkbox" checked={!excluded.includes(c.id)} onChange={e => setExcluded(e.target.checked ? excluded.filter(id => id !== c.id) : [...excluded, c.id])} />
              <span className="min-w-0 flex-1 break-words">{c.name}<span className="block text-xs text-slate-600" dir="ltr">{c.phone || 'Sans numéro valide'}</span></span>
              {sent.includes(c.id) && <span>Envoyé</span>}
            </label>)}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={!numbers.length} onClick={exportContacts}>Exporter les contacts ({numbers.length})</Button>
            <Button type="button" variant="outline" disabled={!numbers.length} onClick={async () => {
              try {
                await navigator.clipboard.writeText(numbers.map(c => c.phone).join('\n'))
                toast.success('Numéros copiés')
              } catch { toast.error('Copie impossible sur cet appareil.') }
            }}>Copier les numéros</Button>
          </div>
          <p className="text-xs text-slate-600">Un seul contact par numéro. Demandez l’accord des participants avant de partager leurs numéros dans un groupe.</p>
          <Input label="Lien d’invitation du groupe" placeholder="https://chat.whatsapp.com/…" type="url" value={invite}
            error={invite && !link ? 'Collez un lien de groupe WhatsApp valide.' : undefined}
            onChange={e => { setInvite(e.target.value); setSent([]) }} />
          <Button fullWidth loading={busy} disabled={!link || !targets.length} onClick={send}>Inviter via Event DZ ({targets.length})</Button>
        </fieldset>
      </div>
    </Modal>
  </>
}
