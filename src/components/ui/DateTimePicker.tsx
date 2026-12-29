'use client'

import { useId, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Modal } from './Modal'
import { Button } from './Button'
import { algiersInputNow } from '@/lib/algiers-time'
import { monthGrid, monthTitle, pickerLabel, shiftMonth, WEEKDAYS } from '@/lib/date-picker'
import { cn } from '@/lib/utils'

const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'))
const MINUTES = ['00', '15', '30', '45']

interface Props {
  label: string
  /** "YYYY-MM-DDTHH:MM" for datetime, "YYYY-MM-DD" for date; empty when unset. */
  value: string
  onChange: (value: string) => void
  mode?: 'datetime' | 'date'
  /** Earliest choice, in the same format as value. */
  min?: string
  required?: boolean
  clearable?: boolean
  error?: string
  hint?: string
  placeholder?: string
  className?: string
}

/** A date field that opens a calendar instead of a keyboard. */
export function DateTimePicker({ label, value, onChange, mode = 'datetime', min, required, clearable, error, hint, placeholder, className }: Props) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<[number, number]>([2027, 0])
  const [day, setDay] = useState('')
  const [hour, setHour] = useState('09')
  const [minute, setMinute] = useState('00')
  const withTime = mode === 'datetime'
  const minDay = min?.slice(0, 10) ?? ''

  const openPicker = () => {
    const base = value || (min && min > algiersInputNow() ? min : algiersInputNow())
    setView([Number(base.slice(0, 4)), Number(base.slice(5, 7)) - 1])
    setDay(value.slice(0, 10))
    setHour(value.slice(11, 13) || '09')
    setMinute(MINUTES.includes(value.slice(14, 16)) ? value.slice(14, 16) : '00')
    setOpen(true)
  }

  const at = (d: string, h: string, m: string) => withTime ? `${d}T${h}:${m}` : d
  const tooEarly = (d: string, h = '23', m = '59') => !!min && at(d, h, m) < (withTime ? min : minDay)
  const chosen = day ? at(day, hour, minute) : ''
  const valid = !!day && !tooEarly(day, hour, minute)

  const pickDay = (d: string) => {
    setDay(d)
    if (!withTime) { onChange(d); setOpen(false); return }
    // Keep the chosen hour if it is still allowed on that day, else jump to the first allowed slot.
    if (tooEarly(d, hour, minute)) {
      const slot = HOURS.flatMap(h => MINUTES.map(m => [h, m] as const)).find(([h, m]) => !tooEarly(d, h, m))
      if (slot) { setHour(slot[0]); setMinute(slot[1]) }
    }
  }

  const [year, month0] = view
  const grid = monthGrid(year, month0)
  const cells = grid.slice(0, Math.ceil((grid.findLastIndex(cell => cell.inMonth) + 1) / 7) * 7)
  const canGoBack = !minDay || `${year}-${String(month0 + 1).padStart(2, '0')}` > minDay.slice(0, 7)

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <span id={`${id}-label`} className="text-sm font-semibold text-[var(--ink-800)]">
        {label}{required && <span className="ms-1 text-[var(--danger)]">*</span>}
      </span>
      <div className="relative">
        <button type="button" onClick={openPicker} aria-labelledby={`${id}-label ${id}-value`}
          aria-describedby={error || hint ? `${id}-description` : undefined} aria-haspopup="dialog"
          className={cn('flex w-full items-center gap-3 rounded-[var(--radius-md)] border-[1.5px] bg-[var(--bg-card)] px-4 py-3 text-start text-[0.875rem] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--brand-glow)]',
            error ? 'border-[var(--danger)]' : 'border-[var(--line-strong)] hover:border-[var(--ink-500)]', clearable && value && 'pe-11')}>
          <CalendarDays className="h-4 w-4 shrink-0 text-[var(--ink-500)]" aria-hidden="true" />
          <span id={`${id}-value`} className={cn('truncate', value ? 'text-[var(--ink-950)]' : 'text-[var(--ink-500)]')}>
            {value ? pickerLabel(value) : placeholder ?? (withTime ? 'Choisir la date et l’heure' : 'Choisir une date')}
          </span>
        </button>
        {clearable && value && <button type="button" onClick={() => onChange('')} aria-label={`Effacer : ${label}`}
          className="absolute end-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--ink-500)] hover:bg-[var(--bg-muted)]">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>}
      </div>
      {error && <p id={`${id}-description`} role="alert" className="text-xs font-medium text-[var(--danger)]">{error}</p>}
      {hint && !error && <p id={`${id}-description`} className="text-xs text-[var(--ink-700)]">{hint}</p>}

      <Modal isOpen={open} onClose={() => setOpen(false)} title={label} size="sm">
        <div className="space-y-5 px-5 pb-5 pt-3">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <button type="button" onClick={() => setView(shiftMonth(year, month0, -1))} disabled={!canGoBack} aria-label="Mois précédent"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--ink-700)] hover:bg-[var(--bg-muted)] disabled:opacity-30">
                <ChevronLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
              </button>
              <p className="text-sm font-semibold capitalize text-[var(--ink-950)]" aria-live="polite">{monthTitle(year, month0)}</p>
              <button type="button" onClick={() => setView(shiftMonth(year, month0, 1))} aria-label="Mois suivant"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--ink-700)] hover:bg-[var(--bg-muted)]">
                <ChevronRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label={monthTitle(year, month0)}>
              {WEEKDAYS.map((w, i) => <span key={i} aria-hidden="true" className="pb-1 text-xs font-medium text-[var(--ink-500)]">{w}</span>)}
              {cells.map(cell => {
                const disabled = !cell.inMonth || tooEarly(cell.date)
                const selected = cell.date === day
                return <button key={cell.date} type="button" disabled={disabled} onClick={() => pickDay(cell.date)}
                  aria-pressed={selected} aria-label={pickerLabel(cell.date)}
                  className={cn('flex h-10 items-center justify-center rounded-xl text-sm tabular-nums transition-colors',
                    !cell.inMonth && 'invisible',
                    selected ? 'bg-[var(--forest)] font-semibold text-[var(--forest-ink)]' : 'text-[var(--ink-950)] hover:bg-[var(--bg-muted)]',
                    disabled && cell.inMonth && 'text-[var(--ink-500)] opacity-40 hover:bg-transparent')}>
                  {cell.day}
                </button>
              })}
            </div>
          </div>

          {withTime && <div className={cn('space-y-3 transition-opacity', !day && 'pointer-events-none opacity-40')}>
            <p className="text-sm font-semibold text-[var(--ink-800)]">Heure <span className="font-normal text-[var(--ink-500)]">(heure d’Algérie)</span></p>
            <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="Heure">
              {HOURS.map(h => {
                const disabled = !!day && tooEarly(day, h, '45')
                return <button key={h} type="button" disabled={disabled} onClick={() => { setHour(h); if (day && tooEarly(day, h, minute)) setMinute(MINUTES.find(m => !tooEarly(day, h, m)) ?? minute) }}
                  aria-pressed={hour === h}
                  className={cn('h-10 rounded-lg text-sm tabular-nums transition-colors',
                    hour === h ? 'bg-[var(--forest)] font-semibold text-[var(--forest-ink)]' : 'bg-[var(--bg-muted)] text-[var(--ink-800)] hover:bg-[var(--line)]',
                    disabled && 'opacity-30 hover:bg-[var(--bg-muted)]')}>
                  {h}
                </button>
              })}
            </div>
            <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Minutes">
              {MINUTES.map(m => {
                const disabled = !!day && tooEarly(day, hour, m)
                return <button key={m} type="button" disabled={disabled} onClick={() => setMinute(m)} aria-pressed={minute === m}
                  className={cn('h-10 rounded-lg text-sm tabular-nums transition-colors',
                    minute === m ? 'bg-[var(--forest)] font-semibold text-[var(--forest-ink)]' : 'bg-[var(--bg-muted)] text-[var(--ink-800)] hover:bg-[var(--line)]',
                    disabled && 'opacity-30')}>
                  :{m}
                </button>
              })}
            </div>
          </div>}

          {withTime && <Button fullWidth size="lg" disabled={!valid} onClick={() => { onChange(chosen); setOpen(false) }}>
            {valid ? pickerLabel(chosen) : 'Choisissez un jour'}
          </Button>}
        </div>
      </Modal>
    </div>
  )
}
