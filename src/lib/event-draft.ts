import type { CreateEventFormData } from '../types'

export type StepErrors = Record<string, string>
export interface StoredEventDraft { formData: Omit<CreateEventFormData, 'images'>; step: number; savedAt: string }

const DRAFT_PREFIX = 'eventdz-event-draft:'
const DRAFT_TTL_MS = 14 * 24 * 60 * 60 * 1000
// Algiers is UTC+1 all year; kept inline so this module has no runtime imports.
const algiersInputNow = (now: number) => new Date(now + 60 * 60_000).toISOString().slice(0, 16)
const isHttpsUrl = (value: string) => { try { return new URL(value).protocol === 'https:' } catch { return false } }

type AgendaDraft = { title?: string | null; description?: string | null; start_time?: string | null; end_time?: string | null; time?: string | null }
// The editor keeps the hour in start_time; drafts saved before 2026-12-31 kept it in time.
const agendaHour = (item: AgendaDraft) => (item.start_time || item.time || '').trim().slice(0, 5)
const agendaFilled = (item: AgendaDraft) => !!(item.title?.trim() || agendaHour(item) || item.description?.trim())

/** A schedule step must have both an hour and a title; fully empty steps are ignored. */
export function agendaError(agenda: AgendaDraft[]): string | undefined {
  for (const item of agenda.filter(agendaFilled)) {
    if (!agendaHour(item)) return 'Indiquez l’heure de chaque étape du programme, ou retirez-la'
    if (!item.title?.trim()) return 'Donnez un titre à chaque étape du programme, ou retirez-la'
  }
  return undefined
}

/** The rows to insert into event_agenda_items, empty steps left out. */
export function agendaRows(agenda: AgendaDraft[], eventId: string) {
  return agenda.filter(agendaFilled).map((item, index) => ({
    event_id: eventId,
    start_time: agendaHour(item),
    end_time: item.end_time?.trim().slice(0, 5) || null,
    title: (item.title ?? '').trim().slice(0, 200),
    description: item.description?.trim() || null,
    order_index: index,
  }))
}

const HOUR = /^(\d{2}):(\d{2})/
const hourMinutes = (hour: string) => { const m = HOUR.exec(hour ?? ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null }

/** "HH:MM" moved by some minutes, wrapping past midnight; empty stays empty. */
export function shiftHour(hour: string, minutes: number): string {
  const start = hourMinutes(hour)
  if (start === null) return ''
  const total = ((start + minutes) % 1440 + 1440) % 1440
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** Length of a schedule step in minutes (an end before the start means past midnight). */
export function stepMinutes(start: string, end: string | null | undefined): number | null {
  const from = hourMinutes(start), to = hourMinutes(end ?? '')
  if (from === null || to === null) return null
  return ((to - from) % 1440 + 1440) % 1440
}

/** Where a new step starts: the last step's end, else its start, else the outing's start hour. */
export function nextAgendaStart(agenda: AgendaDraft[], startDate: string): string {
  const last = [...agenda].reverse().find(item => agendaHour(item) || item.end_time?.trim())
  return last?.end_time?.trim().slice(0, 5) || (last && agendaHour(last)) || (startDate ?? '').slice(11, 16)
}

/** Checks for one wizard step; media checks stay with the uploader. */
export function eventStepErrors(step: number, form: CreateEventFormData, now: number): StepErrors {
  const errors: StepErrors = {}
  if (step === 0) {
    if (!form.title.trim()) errors.title = 'Titre requis'
    else if (form.title.trim().length < 5) errors.title = 'Un titre d’au moins 5 caractères aide les membres à vous trouver'
    if (!form.category_id) errors.category_id = 'Catégorie requise'
    if (!form.description.trim()) errors.description = 'Description requise'
  }
  if (step === 1) {
    if (!form.start_date) errors.start_date = 'Date de début requise'
    else if (form.start_date < algiersInputNow(now)) errors.start_date = 'Le début doit être dans le futur'
    if (!form.end_date) errors.end_date = 'Date de fin requise'
    else if (form.start_date && form.end_date <= form.start_date) errors.end_date = 'La fin doit être après le début'
    const agenda = agendaError(form.agenda)
    if (agenda) errors.agenda = agenda
  }
  if (step === 2) {
    if (form.is_online) {
      if (form.online_link && !isHttpsUrl(form.online_link)) errors.online_link = 'Indiquez un lien complet commençant par https://'
    } else if (!form.wilaya_id) errors.wilaya_id = 'Wilaya requise'
  }
  if (step === 3) {
    if (form.pricing_type !== 'free') {
      if (!(form.price > 0)) errors.price = 'Indiquez un prix supérieur à 0 DZD'
      if (form.pricing_type === 'deposit' && !(form.deposit_amount > 0 && form.deposit_amount <= form.price)) errors.deposit_amount = 'L’acompte doit être compris entre 1 DZD et le prix'
      if (!form.payment_methods.some(method => method !== 'free')) errors.payment_methods = 'Choisissez au moins un moyen de paiement'
    }
    if (form.max_participants != null && !(Number.isInteger(form.max_participants) && form.max_participants >= 1)) errors.max_participants = 'Indiquez au moins 1 place, ou laissez vide pour illimité'
  }
  return errors
}

/** The first step that blocks publishing, so the wizard can jump straight to it. */
export function firstInvalidStep(form: CreateEventFormData, now: number): { step: number; errors: StepErrors } | null {
  for (let step = 0; step <= 3; step++) {
    const errors = eventStepErrors(step, form, now)
    if (Object.keys(errors).length) return { step, errors }
  }
  return null
}

const hasContent = (form: CreateEventFormData) => !!(form.title.trim() || form.description.trim() || form.start_date || form.wilaya_id)

export function readEventDraft(userId: string, now = Date.now()): StoredEventDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_PREFIX + userId)
    if (!raw) return null
    const draft = JSON.parse(raw) as StoredEventDraft
    if (!draft?.formData || typeof draft.formData.title !== 'string' || now - Date.parse(draft.savedAt) > DRAFT_TTL_MS) {
      localStorage.removeItem(DRAFT_PREFIX + userId)
      return null
    }
    return { ...draft, step: Math.min(Math.max(0, Number(draft.step) || 0), 5) }
  } catch { return null }
}

export function writeEventDraft(userId: string, form: CreateEventFormData, step: number) {
  try {
    if (!hasContent(form)) return
    // Picked files cannot be serialized; uploaded images (existing_images) are kept.
    const { images: _files, ...rest } = form
    void _files
    localStorage.setItem(DRAFT_PREFIX + userId, JSON.stringify({ formData: rest, step, savedAt: new Date().toISOString() }))
  } catch { /* storage full or disabled: autosave is best effort */ }
}

export function clearEventDraft(userId: string) {
  try { localStorage.removeItem(DRAFT_PREFIX + userId) } catch { /* ignore */ }
}

const EMPTY_TEXT = {
  address: '', meeting_point: '', maps_link: '', payment_instructions: '',
  what_to_bring: '', rules: '', cancellation_policy: '', safety_notes: '', what_is_included: '',
}

/**
 * What an organizer's next event usually shares with their last one: where
 * it departs from, socials, prices and payment details, rules and safety.
 * Title, description, dates, photos and programme always start fresh.
 */
export const CARRIED_OVER_FIELDS = [
  'category_id', 'language', 'social_links', 'is_public',
  'wilaya_id', 'city_id', 'address', 'meeting_point', 'maps_link', 'is_online',
  'pricing_type', 'price', 'deposit_amount', 'payment_methods', 'payment_instructions', 'payment_deadline_hours',
  'max_participants', 'waitlist_enabled', 'min_age', 'max_age', 'gender_restriction',
  'is_family_friendly', 'is_women_only', 'requires_approval', 'requires_emergency_contact',
  'what_to_bring', 'rules', 'cancellation_policy', 'safety_notes', 'what_is_included',
] as const satisfies readonly (keyof CreateEventFormData)[]

export function carryOverFromEvent(previous: Record<string, unknown>): Partial<CreateEventFormData> {
  const carried: Record<string, unknown> = {}
  for (const field of CARRIED_OVER_FIELDS) {
    const value = previous[field]
    if (value === undefined) continue
    // Nullable text columns become empty strings, which is what the form inputs expect.
    carried[field] = value === null && typeof EMPTY_TEXT[field as keyof typeof EMPTY_TEXT] === 'string' ? '' : value
  }
  if (Array.isArray(carried.payment_methods) && !carried.payment_methods.length) carried.payment_methods = ['free']
  return carried as Partial<CreateEventFormData>
}


/** A repeat outing keeps its length: the new end is the new start plus the original duration. */
export function shiftedDates(startIso: string, endIso: string, newStartIso: string): { start_date: string; end_date: string } {
  const start = Date.parse(startIso)
  const end = Date.parse(endIso)
  const next = Date.parse(newStartIso)
  if (![start, end, next].every(Number.isFinite)) throw new Error('Date invalide')
  const duration = Math.max(0, end - start)
  return { start_date: new Date(next).toISOString(), end_date: new Date(next + duration).toISOString() }
}

/** "8 h", "2 j 4 h", "45 min": the duration shown when picking a new date. */
export function durationLabel(startIso: string, endIso: string): string {
  const minutes = Math.round(Math.max(0, Date.parse(endIso) - Date.parse(startIso)) / 60_000)
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const rest = minutes % 60
  return [days && `${days} j`, hours && `${hours} h`, !days && rest && `${rest} min`].filter(Boolean).join(' ') || '0 min'
}

/** Same weekday and time as the original, on the first week still ahead. */
export function nextWeeklySlot(startIso: string, now = Date.now()): string {
  const start = Date.parse(startIso)
  const week = 7 * 86_400_000
  const weeks = Math.max(1, Math.ceil((now - start) / week))
  return new Date(start + weeks * week).toISOString()
}
