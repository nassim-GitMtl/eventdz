export type Person = { id: string; name: string; withName: string | null }
export type Stop = { name: string; departure: string; present: string[] }
export type TripBus = { lead?: string | null; id: string; name: string; members: string[]; current: Stop }
export type Checkpoint = Stop & { id: string; at: string; busId?: string | null; busName?: string | null; members?: string[] }
export type TripDraft = {
  revision: string
  buses?: TripBus[]
  token: string
  roster: string[]
  current: Stop
  history: Checkpoint[]
}
export type Trip = {
  revision: string
  buses: TripBus[]
  conflict: boolean
  people: Person[]
  current: Stop
  history: (Checkpoint & { people: Person[] })[]
}

export function busRoster(roster: string[], buses: TripBus[], busId: string) {
  const bus = buses.find(b => b.id === busId)
  if (bus) return bus.members
  const assigned = new Set(buses.flatMap(b => b.members))
  return roster.filter(id => !assigned.has(id))
}

export function assignBus(draft: TripDraft, ids: string[], target: string): TripDraft {
  const buses = draft.buses ?? []
  if (target && !buses.some(b => b.id === target)) return draft
  const previous = new Set(busRoster(draft.roster, buses, target))
  const moved = new Set(ids.filter(id => draft.roster.includes(id) && !previous.has(id)))
  if (!moved.size) return draft
  const retain = (id: string) => !moved.has(id)
  return { ...draft, token: crypto.randomUUID(),
    current: { ...draft.current, present: draft.current.present.filter(retain) },
    buses: buses.map(b => ({ ...b,
      lead: b.lead && moved.has(b.lead) ? null : b.lead,
      members: b.id === target ? [...b.members, ...moved] : b.members.filter(retain),
      current: { ...b.current, present: b.current.present.filter(retain) },
    })) }
}

export function setStop(draft: TripDraft, current: Stop, busId = ''): TripDraft {
  const token = crypto.randomUUID()
  return busId ? { ...draft, token, buses: draft.buses?.map(b => b.id === busId ? { ...b, current } : b) }
    : { ...draft, token, current }
}

export function nextStop(draft: TripDraft, name: string, departure: string, busId = ''): TripDraft {
  const buses = draft.buses ?? []
  const bus = buses.find(b => b.id === busId)
  const checkpoint = { ...(bus?.current ?? draft.current), id: crypto.randomUUID(), at: new Date().toISOString(),
    members: busRoster(draft.roster, buses, busId), busId: bus?.id, busName: bus?.name }
  return setStop({ ...draft, history: [...draft.history, checkpoint] }, { name, departure, present: [] }, busId)
}

export function changePresence(stop: Stop, id: string): Stop {
  return { ...stop, present: stop.present.includes(id)
    ? stop.present.filter(value => value !== id) : [...stop.present, id] }
}

// Rebase only disjoint changes. A change to the same bus or to the roster
// must be reviewed before either version can replace the other.
export function mergeBusChanges(before: Trip, local: TripDraft, remote: Trip): TripDraft | null {
  if (before.revision !== local.revision || !before.buses.length ||
      local.roster.length !== remote.people.length || remote.people.some(p => !local.roster.includes(p.id))) return null
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  if (!same(before.current, remote.current) || before.buses.length !== remote.buses.length) return null
  const buses = [...(local.buses ?? [])]
  let merged = false
  for (const old of before.buses) {
    const server = remote.buses.find(b => b.id === old.id)
    if (!server || !same({ ...old, current: server.current }, server)) return null
    if (same(old.current, server.current)) continue
    const index = buses.findIndex(b => b.id === old.id)
    if (index < 0 || !same(buses[index], old) || local.history.some(h => h.busId === old.id)) return null
    buses[index] = server
    merged = true
  }
  return merged ? { ...local, buses, revision: remote.revision, token: crypto.randomUUID() } : null
}
