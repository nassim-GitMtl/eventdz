import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Toaster, toast } from 'react-hot-toast'
import { RollCall } from './RollCall'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { packKey, clearPack, noteKey, type Pack } from '@/lib/trip-pack'
import { paymentBalance, formatDA } from '@/lib/payment-balance'
import { formatDate } from '@/lib/utils'
import type { Event, OrganizerRegistration } from '@/types'

function savedTrips(): Pack[] {
  try {
    return Object.keys(localStorage).filter(k => k.startsWith('eventdz:trip-pack:') && !k.includes(':note:')).flatMap(k => {
      const data = JSON.parse(localStorage.getItem(k)!) as Pack
      if (Date.parse(data.event.end_date) + 86400000 > Date.now()) return [data]
      clearPack(k)
      return []
    })
  } catch { return [] }
}

function Phone({ number }: { number?: string | null }) {
  if (!number) return null
  return <a className="inline-block py-2 font-semibold underline" href={'tel:' + number.replace(/[^0-9+]/g,'')}>{number}</a>
}

function OfflineTrip({ pack }: { pack: Pack }) {
  const event = pack.event as Event
  const rows = pack.rows as OrganizerRegistration[]
  const [search, setSearch] = useState('')
  const [target, setTarget] = useState<OrganizerRegistration | 'announcement' | null>(null)
  const [text, setText] = useState('')
  const [title, setTitle] = useState('')
  function compose(row: OrganizerRegistration | 'announcement') {
    const key = noteKey(event, row === 'announcement' ? row : row.id)
    const note = JSON.parse(localStorage.getItem(key) || '{}')
    setText(note.text || '')
    setTitle(note.title || '')
    setTarget(row)
  }
  const contact = target && target !== 'announcement' ? target : null
  return <article className="space-y-4 rounded-2xl bg-white p-4 text-sm">
    <h2 className="text-xl font-bold">{event.title}</h2>
    <p>{formatDate(event.start_date,'fr','dd/MM · HH:mm')} · {event.meeting_point} {event.address}</p>
    <p className="rounded-lg bg-amber-50 p-3">Copie du {formatDate(new Date(pack.saved).toISOString(),'fr','dd/MM HH:mm')}. Les listes et soldes peuvent avoir changé. Les appels se synchronisent à la reconnexion.</p>
    <RollCall event={event} rows={rows} savedTrip={pack.trip} onContact={compose} onAnnounce={() => compose('announcement')} />
    <details><summary className="py-2 font-semibold">Programme et rendez-vous</summary>
      <p className="whitespace-pre-wrap break-words">{event.description}</p>
      <p className="break-all">{event.maps_link}</p>
    </details>
    <Input aria-label="Rechercher" placeholder="Nom ou téléphone" value={search} onChange={e => setSearch(e.target.value)} />
    <div className="divide-y divide-slate-100">{rows.filter(r => [r.profile?.full_name,r.profile?.phone,...r.companions ?? []].join(' ').toLowerCase().includes(search.trim().toLowerCase())).map(r => {
      const balance = paymentBalance(event,r.amount_paid,r.extras_total)
      return <details key={r.id} className="py-3">
        <summary className="font-semibold">{r.profile?.full_name} · {1+(r.companions?.length ?? 0)} pers.</summary>
        <Phone number={r.profile?.phone} />
        <p>{r.companions?.join(', ')}</p><p>{r.notes}</p>
        <p>Urgence · {r.emergency_contact_name} <Phone number={r.emergency_contact_phone} /></p>
        <p>Payé {formatDA(balance.paid)} · Reste {formatDA(balance.rest)}</p>
        <button className="min-h-11 underline" onClick={() => compose(r)}>Préparer un message</button>
      </details>
    })}</div>
    <a className="block py-3 font-semibold underline" href={'/dashboard/outings/'+event.id}>Revenir à la sortie en ligne</a>
    <button className="py-2 text-red-700" onClick={() => {
      if (confirm('Supprimer cette copie et ses brouillons ?')) { clearPack(packKey(event)); location.reload() }
    }}>Supprimer la copie</button>
    <Modal isOpen={!!target} onClose={() => setTarget(null)} title={contact?.profile?.full_name || 'Annonce'}>
      {contact && <Phone number={contact.profile?.phone} />}
      {!contact && <Input label="Titre" value={title} onChange={e=>setTitle(e.target.value)} />}
      <Textarea label="Brouillon" rows={4} value={text} onChange={e=>setText(e.target.value)} />
      <p className="my-3">À envoyer depuis la sortie en ligne après reconnexion.</p>
      <Button onClick={()=>{
        try {
          localStorage.setItem(noteKey(event,contact?.id ?? 'announcement'),JSON.stringify({title,text}))
          setTarget(null); toast.success('Brouillon enregistré')
        } catch { toast.error('Stockage indisponible') }
      }}>Garder le brouillon</Button>
    </Modal>
  </article>
}

const packs = savedTrips()
createRoot(document.getElementById('trip-root')!).render(<main className="mx-auto max-w-xl space-y-4 p-4">
  <Toaster /><h1 className="text-2xl font-bold">Event DZ · Hors ligne</h1>
  {!packs.length && <p>Aucune sortie enregistrée sur cet appareil. Ouvrez le mode sortie avec une connexion pour préparer votre prochaine sortie.</p>}
  {packs.map(pack=><OfflineTrip key={pack.event.id} pack={pack} />)}
  <button className="block py-4 font-semibold underline" onClick={() => location.assign('/')}>Réessayer en ligne</button>
</main>)
