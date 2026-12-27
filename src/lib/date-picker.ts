// Calendar arithmetic on wall-clock strings ("2027-01-16" and "2027-01-16T16:00").
// Everything runs in UTC so the visitor's own timezone never shifts a day.

export interface DayCell { date: string; day: number; inMonth: boolean }

const pad = (n: number) => String(n).padStart(2, '0')
const ymd = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`

/** Six Monday-first weeks covering the month (month0 is 0 for January). */
export function monthGrid(year: number, month0: number): DayCell[] {
  const first = new Date(Date.UTC(year, month0, 1))
  const lead = (first.getUTCDay() + 6) % 7
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(Date.UTC(year, month0, 1 - lead + i))
    return { date: ymd(d), day: d.getUTCDate(), inMonth: d.getUTCMonth() === (month0 + 12) % 12 }
  })
}

/** "2027-01-16T16:00" plus minutes, in the same format. */
export function addMinutes(value: string, minutes: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value)
  if (!m) return value
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5] + minutes))
  return `${ymd(d)}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
}

/** Minutes from a to b, or null when either value is incomplete. */
export function minutesBetween(a: string, b: string): number | null {
  const parse = (v: string) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? Date.parse(`${v}:00Z`) : NaN
  const diff = (parse(b) - parse(a)) / 60_000
  return Number.isFinite(diff) ? diff : null
}

/** Next month or previous month as [year, month0]. */
export function shiftMonth(year: number, month0: number, by: number): [number, number] {
  const d = new Date(Date.UTC(year, month0 + by, 1))
  return [d.getUTCFullYear(), d.getUTCMonth()]
}

/** "Sam. 16 janv. 2027 · 16:00", or the date alone for a date value. */
export function pickerLabel(value: string, locale = 'fr-FR'): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(value)
  if (!m) return ''
  const date = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  const day = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date)
  const text = m[4] ? `${day} · ${m[4]}:${m[5]}` : day
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Monday-first initials and the month title, in French. */
export const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
export const monthTitle = (year: number, month0: number, locale = 'fr-FR') =>
  new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month0, 1)))
