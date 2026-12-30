'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Bus, History, MapPin, Megaphone, MessageCircle, Phone, PhoneCall, Share2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { createSupabaseClient } from '@/lib/supabase'
import { packKey, makePack, clearPack } from '@/lib/trip-pack'
import { TripBuses } from './TripBuses'
import { mergeBusChanges, busRoster, setStop, changePresence, nextStop, type Trip, type TripDraft, type Stop } from '@/lib/trip-day'
import { directionsUrl, locationQuery, safeMapsLink } from '@/lib/event-location'
import { telLink } from '@/lib/profile-contact'
import { formatDate } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Input } from '@/components/ui/Input'
import type { Event, OrganizerRegistration } from '@/types'

type Props = {
  savedTrip?: Trip
  event: Event
  delegate?: { id: string; name: string; userId: string }
  rows: OrganizerRegistration[]
  onContact?: (row: OrganizerRegistration) => void
  onAnnounce?: () => void
}

const action = 'flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[var(--line)] px-2 text-sm font-semibold'
const tabs = { all: 'Tous', missing: 'À vérifier', emergency: 'Urgences', history: 'Historique' }

export function RollCall({ event, rows, onContact, onAnnounce, delegate, savedTrip }: Props) {
  const [saved, setSaved] = useState(!!savedTrip)
  const cacheKey = packKey(event)
  const assignedId = delegate?.id
  const [revoked, setRevoked] = useState(false)
  const key = delegate ? `bus-check:v1:${delegate.userId}:${event.id}:${assignedId}` : `trip-day:v1:${event.organizer_id}:${event.id}`
  const [open, setOpen] = useState(false)
  const [selectedBus, setSelectedBus] = useState<string | null>(null)
  const [trip, setTrip] = useState<Trip | null>(savedTrip ?? null)
  const [tab, setTab] = useState<keyof typeof tabs>('all')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<'new' | 'edit' | null>(null)
  const [name, setName] = useState('')
  const [time, setTime] = useState('')
  const [state, setState] = useState<'ready' | 'sync' | 'offline' | 'conflict'>('ready')
  const [pending, setPending] = useState<TripDraft | null>(null)
  const [volatile, setVolatile] = useState(false)
  const draft = useRef<TripDraft | null>(null)
  const syncing = useRef(false)
  const previous = useRef<Trip | null>(null)
  const contacts = new Map(rows.map(row => [row.roster_id, row]))
  const query = locationQuery({ meetingPoint: event.meeting_point, address: event.address, wilaya: event.wilaya?.name_fr })
  const map = safeMapsLink(event.maps_link) || (query && directionsUrl(query))
  const roster = trip?.people ?? []
  const buses = pending?.buses ?? trip?.buses ?? []
  const activeBus = selectedBus === null ? buses[0] : buses.find(b => b.id === selectedBus)
  const busId = activeBus?.id ?? ''
  const members = new Set(busRoster(roster.map(p => p.id), buses, busId))
  const people = roster.filter(p => members.has(p.id))
  const owners = new Set(people.map(p => p.id.split(':')[0]))
  const stop = activeBus?.current ?? pending?.current ?? trip?.current
  const base: TripDraft | null = pending ?? (trip && { revision: trip.revision, roster: roster.map(p => p.id),
    token: trip.revision, current: trip.current, buses, history: [] })
  const present = new Set(stop?.present)
  const missing = people.filter(p => !present.has(p.id))
  const needle = search.trim().toLowerCase()

  // Store only opaque roster IDs, stop labels and times. Phone numbers stay in memory.
  const remember = useCallback((value: TripDraft | null) => {
    draft.current = value
    setPending(value)
    try {
      if (value) localStorage.setItem(key, JSON.stringify(value))
      else localStorage.removeItem(key)
      setVolatile(false)
    } catch { setVolatile(true) }
  }, [key])

  const sync = useCallback(async () => {
    if (syncing.current) return
    if (!navigator.onLine) { setState('offline'); return }
    syncing.current = true
    setState('sync')
    try {
      // A tap during a request belongs to the following revision.
      do {
        const sent = draft.current
        const client = createSupabaseClient()
        const args = { target_event: event.id, ...(sent && { draft: sent }) }
        const { data, error } = assignedId
          ? await client.rpc('bus_checklist', { ...args, target_bus: assignedId })
          : await client.rpc('trip_day', args)
        if (assignedId && error?.code === '42501') {
          setRevoked(true)
          setTrip(null)
          remember(null)
          setState('ready')
          return
        }
        if (error || !data) throw error
        const latest = draft.current
        const before = previous.current
        previous.current = data
        setTrip(data)
        if (data.conflict || (!sent && latest && latest.revision !== data.revision)) {
          const merged = !assignedId && before && latest && mergeBusChanges(before, latest, data)
          if (merged) { remember(merged); continue }
          setState('conflict')
          return
        }
        if (latest === sent) {
          if (sent) remember(null)
        } else if (latest && sent) {
          remember({ ...latest, revision: data.revision, history: latest.history.slice(sent.history.length) })
        }
      } while (draft.current)
      setState('ready')
    } catch { setState('offline') }
    finally { syncing.current = false }
  }, [event.id, remember, assignedId])

  useEffect(() => {
    if (!pending || state !== 'ready') return
    const timer = setTimeout(() => void sync(), 350)
    return () => clearTimeout(timer)
  }, [pending, state, sync])

  useEffect(() => {
    if (revoked || (!open && !pending)) return
    const retry = () => { if (state !== 'conflict') void sync() }
    const offline = () => { if (state !== 'conflict') setState('offline') }
    window.addEventListener('offline', offline)
    window.addEventListener('online', retry)
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible' && (state === 'offline' || (state === 'ready' && !draft.current))) retry()
    }, 15000)
    return () => {
      window.removeEventListener('offline', offline)
      window.removeEventListener('online', retry)
      clearInterval(timer)
    }
  }, [open, pending, state, sync, revoked])

  useEffect(() => {
    if (!saved || !trip || delegate || trip.conflict) return
    try {
      const existing = localStorage.getItem(cacheKey)
      if (existing) localStorage.setItem(cacheKey, JSON.stringify(savedTrip ? { ...JSON.parse(existing), trip } : makePack(event, rows, trip)))
    } catch { toast.error("Copie hors ligne non actualisée.") }
  }, [cacheKey, saved, trip, delegate, savedTrip, event, rows])

  function togglePack() {
    if (!trip) return
    try {
      if (saved) {
        if (!confirm('Supprimer la copie hors ligne et ses brouillons sur cet appareil ?')) return
        clearPack(cacheKey)
      } else {
        if (!confirm('Conserver sur cet appareil les listes, coordonnées, contacts d’urgence et soldes jusqu’au lendemain de la sortie ou à la déconnexion ? Utilisez votre appareil personnel.')) return
        localStorage.setItem(cacheKey, JSON.stringify(makePack(event, rows, trip)))
      }
      setSaved(!saved)
    } catch { toast.error('Espace insuffisant ou stockage indisponible.') }
  }

  function start() {
    if (!delegate && !savedTrip) {
      try {
        const stored = localStorage.getItem(cacheKey)
        setSaved(!!stored)
        if (stored && !trip) setTrip(JSON.parse(stored).trip)
      } catch { setVolatile(true) }
    }
    if (!draft.current) {
      try {
        const stored = localStorage.getItem(key)
        if (stored) remember(JSON.parse(stored))
      } catch { setVolatile(true) }
    }
    setOpen(true)
    setSearch('')
    setTab('all')
    void sync()
  }

  function save(current: Stop, archive = false) {
    if (!base || !stop || state === 'conflict') return
    remember(archive ? nextStop(base, current.name, current.departure, busId) : setStop(base, current, busId))
  }

  async function share() {
    if (!map) return
    try {
      if (navigator.share) await navigator.share({ title: event.title, text: event.meeting_point || event.title, url: map })
      else { await navigator.clipboard.writeText(map); toast.success('Lien du rendez-vous copié') }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') toast.error('Partage indisponible sur cet appareil.')
    }
  }

  const history = [...(pending?.history ?? []).filter(h => !trip?.history.some(saved => saved.id === h.id)).map(item => ({
    ...item, people: roster.filter(p => !item.members || item.members.includes(p.id)),
  })).reverse(), ...(trip?.history ?? [])].filter(h => !busId || h.busId === busId)
  if (revoked) return <p role="status" className="p-3 text-sm">Vous n’avez plus accès à cet appel.</p>
  return <div>
    <Button fullWidth variant="secondary" onClick={start}><Bus size={19} /> {delegate ? 'Appel de mon bus · ' + delegate.name : 'Mode sortie · Faire l’appel'}</Button>
    {pending && !open && <p className="mt-1 text-center text-xs">Appel à synchroniser</p>}
    <Modal title={delegate ? 'Appel · ' + delegate.name : 'Mode sortie'} size="lg" isOpen={open} onClose={() => { setOpen(false); setEditing(null) }}>
      <div className="space-y-3 text-sm">
        <div className="flex items-center justify-between gap-2">
          <h3 className="truncate font-semibold">{event.title}</h3>
          <button type="button" className="min-h-10 shrink-0 underline" disabled={state === 'sync' || state === 'conflict'} onClick={() => void sync()}>
            {state === 'sync' ? 'Synchronisation…' : state === 'offline' ? 'Réessayer' : 'Actualiser'}
          </button>
        </div>
        {!delegate && !savedTrip && trip && <button type="button" disabled={!saved && state !== 'ready'} className="min-h-11 w-full rounded-xl border border-[var(--line)] font-semibold" onClick={togglePack}>
          {saved ? '✓ Sortie disponible hors ligne · Retirer' : 'Enregistrer la sortie hors ligne'}
        </button>}
        {saved && !savedTrip && <a className="block py-2 text-center font-semibold underline" href="/trip-kit/index.html">Ouvrir la copie hors ligne</a>}
        {volatile && <p role="alert">Stockage indisponible. Gardez cette page ouverte.</p>}
        {state === 'offline' && <p role="status" className="rounded-xl bg-amber-50 p-3 text-amber-950">
          {trip ? 'Synchronisation indisponible. Liste possiblement ancienne. Reprise automatique à la reconnexion.' : 'Connectez-vous pour charger la liste avant le départ.'}
        </p>}
        {pending && <p role="status" className="font-semibold text-amber-800">Modifications en attente de synchronisation</p>}
        {state === 'conflict' && pending && trip && <div role="alert" className="space-y-2 rounded-xl bg-amber-50 p-3">
          <p>La liste ou l’appel a changé ailleurs. Vérifiez les deux versions avant de choisir.</p>
          <p>Sur le serveur · {trip.current.name} · {trip.people.filter(p => trip.current.present.includes(p.id)).map(p => p.name).join(', ') || 'Aucun présent'}</p>
          {trip.buses?.map(b => <p key={b.id}>{b.name} · serveur {b.current.present.length}/{b.members.length} · ici {buses.find(local => local.id === b.id)?.current.present.length ?? 0} cochés</p>)}
          <p>Sur cet appareil · {pending.current.name} · {pending.current.present.length} cochés sur {pending.roster.length}</p>
          <Button variant="outline" onClick={() => {
            if (confirm('Abandonner les changements locaux et les étapes non synchronisées ?')) { remember(null); setState('ready') }
          }}>Reprendre la version du serveur</Button>
          {!delegate && !buses.length && !trip.buses?.length && pending.roster.length === roster.length && roster.every(p => pending.roster.includes(p.id)) &&
            <Button onClick={() => {
              if (confirm('Remplacer l’appel en cours sur le serveur par celui de cet appareil ?')) {
                remember({ ...pending, revision: trip.revision, token: crypto.randomUUID() })
                setState('ready')
              }
            }}>Utiliser mon appel</Button>}
        </div>}
        {!delegate && trip && base && <TripBuses draft={base} people={roster} selected={busId} update={remember}
          disabled={state === 'conflict'} select={id => { setSelectedBus(id); setTab('all'); setEditing(null); setSearch('') }} />}
        {stop && trip && <>
          <div className="rounded-2xl bg-[var(--forest)] p-4 text-[var(--forest-ink)]">
            <button className="flex w-full items-center justify-between gap-3 text-start" disabled={state === 'conflict'}
              onClick={() => { setName(stop.name); setTime(stop.departure); setEditing('edit') }}>
              <span className="break-words font-semibold">{buses.length ? (activeBus?.name ?? 'Sans bus') + ' · ' : ''}{stop.name} {stop.departure && `· Départ à ${stop.departure}`}</span>
              <span className="text-xs underline">Modifier</span>
            </button>
            <div className="my-3 flex items-center justify-between gap-2" aria-live="polite">
              <span><strong className="text-3xl tabular-nums">{people.length - missing.length}/{people.length}</strong> présents</span>
              <button className="min-h-11 rounded-xl bg-white px-3 font-semibold text-[var(--ink-950)]"
                onClick={() => { setTab('missing'); setSearch('') }}>
                {missing.length ? `${missing.length} à vérifier` : !people.length ? 'Liste vide' : state === 'ready' && !pending ? activeBus ? 'Bus au complet' : buses.length ? 'Tous cochés ici' : 'Groupe au complet' : 'Tous cochés ici'}
              </button>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/20"><div className="h-full bg-emerald-300" style={{width: people.length ? `${100 * (1 - missing.length / people.length)}%` : 0}} /></div>
          </div>
          {editing ? <form className="space-y-3" onSubmit={e => {
            e.preventDefault()
            if (!name.trim()) return
            save({ ...stop, name: name.trim(), departure: time }, editing === 'new')
            setEditing(null); setTab('all'); setSearch('')
          }}>
            <Input required label={editing === 'new' ? 'Prochaine étape' : 'Étape'} placeholder="Ex. Retour au bus" maxLength={80} value={name} onChange={e => setName(e.target.value)} />
            <Input label="Heure de départ (facultative)" type="time" value={time} onChange={e => setTime(e.target.value)} />
            {editing === 'new' && <p>L’appel actuel sera conservé dans l’historique de l’organisateur avec {missing.length} personne(s) à vérifier. Le prochain commencera à zéro.</p>}
            <div className="flex gap-2"><Button type="button" variant="outline" onClick={() => setEditing(null)}>Annuler</Button>
              <Button disabled={!name.trim() || state === 'conflict'}>{editing === 'new' ? 'Archiver et démarrer' : 'Enregistrer'}</Button></div>
          </form> : <Button fullWidth disabled={!people.length || state === 'conflict'} onClick={() => { setName(''); setTime(''); setEditing('new') }}>Nouvel appel{activeBus ? ' · ' + activeBus.name : ''}</Button>}
        </>}
        {event.meeting_point && <p className="break-words"><strong>Rendez-vous</strong> · {event.meeting_point}</p>}
        <div className="grid grid-cols-2 gap-2">
          {!delegate && <><button className={action} onClick={onAnnounce}><Megaphone size={17} /> Annonce générale</button>
          <button className={action} onClick={() => { setTab('emergency'); setSearch('') }}><PhoneCall size={17} /> Urgences</button></>}
          {map && <>
            <a href={map} target="_blank" rel="noopener noreferrer" className={action}><MapPin size={17} />Itinéraire</a>
            <button className={action} onClick={share}><Share2 size={17} />Partager le lieu</button>
          </>}
        </div>
        <div className="flex gap-1 rounded-xl bg-[var(--bg-muted)] p-1">
          {(Object.keys(tabs) as (keyof typeof tabs)[]).filter(t => t !== 'emergency' && (!delegate || t !== 'history')).map(t =>
            <button key={t} aria-pressed={tab === t} onClick={() => { setTab(t); setSearch('') }}
              className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-lg text-xs font-semibold aria-pressed:bg-white aria-pressed:shadow-sm">
              {t === 'history' && <History size={14} />}{tabs[t]}
            </button>)}
        </div>
        {tab === 'history' ? <div className="space-y-2">
          {!busId && history.some(h => h.busName) && <p className="font-semibold">Historique de tous les bus</p>}
          {!history.length && <p>Aucun appel archivé.</p>}
          {history.map(h => <details key={h.id} className="rounded-xl border border-[var(--line)] p-3">
            <summary className="cursor-pointer font-semibold">{h.busName && h.busName + ' · '}{h.name} · {h.people.filter(p => h.present.includes(p.id)).length}/{h.people.length} · {formatDate(h.at, 'fr', 'dd/MM HH:mm')}</summary>
            {h.departure && <p>Départ prévu à {h.departure}</p>}
            {h.people.map(p => <p key={p.id} className="mt-2">{h.present.includes(p.id) ? '✓ Présent' : 'À vérifier'} · {p.name}{p.withName && ` (avec ${p.withName})`}</p>)}
          </details>)}
        </div> : <>
          <Input aria-label="Rechercher une personne" placeholder="Rechercher une personne" value={search} onChange={e => setSearch(e.target.value)} />
          {tab === 'missing' && !missing.length && trip && <p>Aucune personne à vérifier sur cette liste.</p>}
          <div className="max-h-[40dvh] divide-y divide-slate-100 overflow-y-auto">
            {tab === 'emergency' ? <>
              <h4 className="py-2 font-semibold">Contacts d’urgence par inscription</h4>
              {rows.filter(r => !buses.length || owners.has(r.roster_id ?? '')).filter(r => r.profile?.full_name?.toLowerCase().includes(needle) || r.companions?.some(n => n.toLowerCase().includes(needle))).map(r => {
                const digits = r.emergency_contact_phone?.replace(/[^0-9+]/g, '')
                const tel = digits && /^\+?\d{7,15}$/.test(digits) ? 'tel:' + digits : null
                return <div key={r.id} className="flex items-center justify-between gap-2 py-3">
                  <div><strong>{r.profile?.full_name}</strong><p>{r.emergency_contact_name} {r.emergency_contact_phone || 'Numéro non renseigné'}</p></div>
                  {tel && <a href={tel} className={action}>Appeler</a>}
                </div>
              })}
            </> : (tab === 'missing' ? missing : people).filter(p => [p.name,p.withName].join(' ').toLowerCase().includes(needle)).map(p => {
              const row = contacts.get(p.id.split(':')[0])
              const phone = telLink(row?.profile?.phone)
              const owner = p.withName || p.name
              return <div key={p.id} className="flex items-center gap-2 py-2">
                <label className="flex min-h-12 min-w-0 flex-1 items-center gap-3">
                  <input type="checkbox" className="h-7 w-7 shrink-0 accent-emerald-700" disabled={state === 'conflict'}
                    checked={present.has(p.id)} onChange={() => stop && save(changePresence(stop, p.id))} />
                  <span className="min-w-0 break-words font-semibold">{p.name}
                    {p.withName && <span className="block text-xs font-normal text-slate-600">Avec {p.withName}</span>}
                  </span>
                </label>
                {phone && <a href={phone} aria-label={`Appeler ${owner}`} className={action + ' min-w-11'}><Phone size={18} /></a>}
                {row && onContact && <button className={action + ' min-w-11'} aria-label={`Écrire à ${owner}`} onClick={() => onContact(row)}><MessageCircle size={18} /></button>}
              </div>
            })}
          </div>
        </>}
      </div>
    </Modal>
  </div>
}
