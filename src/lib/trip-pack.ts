import type { Event, OrganizerRegistration } from '@/types'
import type { Trip } from './trip-day'

const prefix = 'eventdz:trip-pack:'
export const packKey = (event: Pick<Event,'id'|'organizer_id'>) => prefix + event.organizer_id + ':' + event.id
export function noteKey(event: Event, recipient: string) {
  return packKey(event) + ':note:' + recipient
}

export function loadNote(id: string) {
  try { return JSON.parse(localStorage.getItem(id) || '{}') as {title?:string;text?:string} }
  catch { return {} }
}

export function makePack(event: Event, rows: OrganizerRegistration[], trip: Trip) {
  const { id, organizer_id, title, start_date, end_date, meeting_point, address, maps_link, pricing_type, price, deposit_amount, description } = event
  return {
    event: { id, organizer_id, title, start_date, end_date, meeting_point, address, maps_link, pricing_type, price, deposit_amount, description },
    rows: rows.map(r => ({
      id:r.id, roster_id:r.roster_id, status:r.status, companions:r.companions,
      profile:{full_name:r.profile?.full_name, phone:r.profile?.phone},
      emergency_contact_name:r.emergency_contact_name, emergency_contact_phone:r.emergency_contact_phone,
      amount_paid:r.amount_paid, extras_total:r.extras_total, notes:r.notes,
    })),
    saved:Date.now(), trip,
  }
}
export type Pack = ReturnType<typeof makePack>

export function clearPack(key: string) {
  for (const k of Object.keys(localStorage)) if (k === key || k.startsWith(key + ':note:')) localStorage.removeItem(k)
}

export function cleanPacks(userId?: string) {
  try {
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith(prefix) || k.includes(':note:')) continue
      const data = JSON.parse(localStorage.getItem(k) || 'null') as Pack
      if (!userId || data.event.organizer_id !== userId || Date.parse(data.event.end_date) + 86400000 < Date.now()) clearPack(k)
    }
  } catch { /* Device storage is disabled. */ }
}
