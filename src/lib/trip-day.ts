export type Person = { id: string; name: string; withName: string | null }
export type Stop = { name: string; departure: string; present: string[] }
export type Checkpoint = Stop & { id: string; at: string }
export type TripDraft = {
  revision: string
  token: string
  roster: string[]
  current: Stop
  history: Checkpoint[]
}
export type Trip = {
  revision: string
  conflict: boolean
  people: Person[]
  current: Stop
  history: (Checkpoint & { people: Person[] })[]
}

export function nextStop(draft: TripDraft, name: string, departure: string): TripDraft {
  return { ...draft, token: crypto.randomUUID(),
    history: [...draft.history, { ...draft.current, id: crypto.randomUUID(), at: new Date().toISOString() }],
    current: { name, departure, present: [] } }
}

export function changePresence(stop: Stop, id: string): Stop {
  return { ...stop, present: stop.present.includes(id)
    ? stop.present.filter(value => value !== id) : [...stop.present, id] }
}
