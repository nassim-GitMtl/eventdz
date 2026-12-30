'use client'

import { useState } from 'react'
import { Bus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { assignBus, busRoster, type Person, type TripDraft } from '@/lib/trip-day'

type Props = {
  draft: TripDraft
  people: Person[]
  selected: string
  select: (id: string) => void
  update: (draft: TripDraft) => void
  disabled: boolean
}

export function TripBuses({ draft, people, selected, select, update, disabled }: Props) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [search, setSearch] = useState('')
  const buses = draft.buses ?? []
  const unassigned = busRoster(draft.roster, buses, '')
  const choices = [...buses, { id: '', name: 'Sans bus', members: unassigned, current: draft.current }]
  const assigned = new Map(choices.flatMap(b => b.members.map(id => [id, b.id] as const)))
  const active = buses.find(b => b.id === selected)
  const groups = new Map<string, Person[]>()
  for (const person of people) {
    const registration = person.id.split(':')[0]
    if (!groups.has(registration)) groups.set(registration, [])
    groups.get(registration)!.push(person)
  }
  function picker(ids: string[], label: string) {
    const values = new Set(ids.map(id => assigned.get(id) ?? ''))
    return <select aria-label={label} className="min-h-11 w-[43%] rounded-lg border border-[var(--line)] bg-white px-2 text-sm"
      value={values.size === 1 ? assigned.get(ids[0]) ?? '' : 'mixed'}
      onChange={e => update(assignBus(draft, ids, e.target.value))}>
      {values.size > 1 && <option disabled value="mixed">Répartis</option>}
      {choices.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
    </select>
  }
  return <fieldset disabled={disabled} className="min-w-0 space-y-2">
    <div className="flex items-center justify-between gap-2">
      <span className="font-semibold">{buses.length ? `${buses.length} bus · ${people.length} personnes` : 'Transport'}</span>
      <button type="button" className="flex min-h-11 items-center gap-1 font-semibold underline" onClick={() => setEditing(!editing)}>
        <Bus size={17} />{editing ? 'Retour à l’appel' : buses.length ? 'Gérer les bus' : 'Ajouter des bus'}
      </button>
    </div>
    {!!buses.length && <div className="grid grid-cols-2 gap-2">
      {choices.map(b => <button key={b.id} type="button" aria-pressed={selected === b.id} onClick={() => select(b.id)}
        className="flex min-h-12 items-center justify-between gap-2 rounded-xl border border-[var(--line)] px-3 text-start aria-pressed:border-[var(--forest)] aria-pressed:bg-emerald-50">
        <strong className={b.id || !unassigned.length ? 'break-all' : 'text-amber-800'}>{b.name}</strong>
        <span className="shrink-0 tabular-nums">{b.members.filter(id => b.current.present.includes(id)).length}/{b.members.length}</span>
      </button>)}
    </div>}
    {!!buses.length && !!unassigned.length && <p role="status" className="text-amber-800">{unassigned.length} personne(s) sans bus · à répartir</p>}
    {editing && <div className="space-y-3 rounded-xl border border-[var(--line)] p-3">
      <form className="flex items-end gap-2" onSubmit={e => {
        e.preventDefault()
        const label = name.trim() || `Bus ${buses.length + 1}`
        const id = crypto.randomUUID()
        update({ ...draft, token: crypto.randomUUID(), buses: [...buses, { id, name: label, members: [],
          current: { name: 'Départ', departure: '', present: [] } }] })
        select(id)
        setName('')
      }}>
        <div className="min-w-0 flex-1"><Input label="Nom du nouveau bus" value={name} placeholder={`Bus ${buses.length + 1}`} maxLength={40} onChange={e => setName(e.target.value)} /></div>
        <Button type="submit" disabled={choices.some(b => b.name.toLowerCase() === (name.trim() || `Bus ${buses.length + 1}`).toLowerCase())}><Plus size={16} />Ajouter</Button>
      </form>
      {active && !active.members.length && <button type="button" className="text-red-700 underline" onClick={() => {
        if (!confirm(`Retirer le bus vide « ${active.name} » ? Les anciens appels seront conservés.`)) return
        update({ ...draft, token: crypto.randomUUID(), buses: buses.filter(b => b.id !== active.id) })
        select('')
      }}>Retirer {active.name}</button>}
      {!!buses.length && <>
        <p className="text-xs">Choisissez un bus pour tout un groupe ou pour chaque personne. Après un changement de bus, la présence doit être vérifiée à nouveau.</p>
        <Input aria-label="Filtrer les groupes" placeholder="Rechercher un nom" value={search} onChange={e => setSearch(e.target.value)} />
        <div className="max-h-[40dvh] divide-y divide-slate-200 overflow-auto">
          {[...groups.entries()].filter(([, group]) => group.some(p => p.name.toLowerCase().includes(search.trim().toLowerCase()))).map(([id, group]) =>
            <div key={id} className="space-y-1 py-2">
              {group.length > 1 && <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 p-1">
                <strong className="min-w-0 flex-1 break-words">Groupe de {group[0].name} ({group.length})</strong>
                {picker(group.map(p => p.id), `Groupe de ${group[0].name}`)}
              </div>}
              {group.map(p => <div key={p.id} className="flex items-center justify-between gap-2">
                <span className="min-w-0 flex-1 break-words">{p.name}</span>{picker([p.id], `Bus de ${p.name}`)}
              </div>)}
            </div>)}
        </div>
        <Button fullWidth variant="secondary" onClick={() => setEditing(false)}>Retour à l’appel</Button>
      </>}
    </div>}
  </fieldset>
}
