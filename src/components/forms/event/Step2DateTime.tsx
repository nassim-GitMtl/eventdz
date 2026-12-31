'use client'

import { algiersInputNow } from '@/lib/algiers-time'
import { Plus, Trash2 } from 'lucide-react'
import { Input } from '@/components/ui/Input'
import { DateTimePicker } from '@/components/ui/DateTimePicker'
import { addMinutes, minutesBetween } from '@/lib/date-picker'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { nextAgendaStart, shiftHour, stepMinutes } from '@/lib/event-draft'
import type { CreateEventFormData } from '@/types'

interface Props {
  formData: CreateEventFormData
  update: (key: keyof CreateEventFormData, value: unknown) => void
  errors: Record<string, string>
}

const DURATIONS = [
  { minutes: 120, label: '2 h' }, { minutes: 180, label: '3 h' }, { minutes: 240, label: '4 h' },
  { minutes: 360, label: '6 h' }, { minutes: 480, label: 'Journée' }, { minutes: 1440, label: '24 h' }, { minutes: 2880, label: '2 jours' },
]

// Quick lengths for one schedule step; each sets the step's end from its start.
const STEP_DURATIONS = [
  { minutes: 15, label: '15 min' }, { minutes: 30, label: '30 min' }, { minutes: 45, label: '45 min' },
  { minutes: 60, label: '1 h' }, { minutes: 90, label: '1 h 30' }, { minutes: 120, label: '2 h' }, { minutes: 180, label: '3 h' },
]

function formatDuration(minutes: number) {
  const days = Math.floor(minutes / 1440), hours = Math.floor(minutes % 1440 / 60), rest = minutes % 60
  return [days && `${days} j`, hours && `${hours} h`, rest && `${rest} min`].filter(Boolean).join(' ')
}

export function Step2DateTime({ formData, update, errors }: Props) {
  const duration = minutesBetween(formData.start_date, formData.end_date)
  // Moving the start keeps the same length; a first start defaults to three hours.
  const setStart = (value: string) => {
    update('start_date', value)
    update('end_date', addMinutes(value, duration && duration > 0 ? duration : 180))
  }

  const addAgendaItem = () => {
    update('agenda', [...formData.agenda, {
      title: '',
      description: null,
      start_time: nextAgendaStart(formData.agenda, formData.start_date),
      end_time: null,
      order_index: formData.agenda.length,
    }])
  }

  const updateAgendaItem = (index: number, field: string, value: string) => {
    const updated = formData.agenda.map((item, i) =>
      i === index ? { ...item, [field]: value } : item
    )
    update('agenda', updated)
  }

  const removeAgendaItem = (index: number) => {
    update('agenda', formData.agenda.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="section-title mb-1">Date & Horaire</h2>
        <p className="text-sm text-[var(--ink-700)]">Quand se déroule votre événement ?</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <DateTimePicker
          label="Début (heure d’Algérie)"
          value={formData.start_date}
          onChange={setStart}
          error={errors.start_date}
          required
          min={algiersInputNow()}
        />
        <DateTimePicker
          label="Fin (heure d’Algérie)"
          value={formData.end_date}
          onChange={value => update('end_date', value)}
          error={errors.end_date}
          required
          min={formData.start_date || algiersInputNow()}
        />
      </div>
      {formData.start_date && <div>
        <p className="mb-2 text-xs font-medium text-[var(--ink-700)]">Durée{duration !== null && duration > 0 && <span className="text-[var(--ink-500)]"> · {formatDuration(duration)}</span>}</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Durée">
          {DURATIONS.map(({ minutes, label }) => <button key={minutes} type="button" aria-pressed={duration === minutes}
            onClick={() => update('end_date', addMinutes(formData.start_date, minutes))}
            className={cn('min-h-9 rounded-full border px-3.5 text-xs font-semibold transition-colors',
              duration === minutes ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--forest-ink)]' : 'border-[var(--line-strong)] bg-white text-[var(--ink-800)] hover:bg-[var(--bg-muted)]')}>
            {label}
          </button>)}
        </div>
      </div>}

      {/* Recurring */}
      <div>
        <label className="flex items-center gap-3 cursor-pointer p-3 rounded-xl bg-[var(--bg-muted)] hover:bg-[var(--bg-muted)] transition-colors">
          <input
            type="checkbox"
            checked={formData.is_recurring}
            onChange={e => update('is_recurring', e.target.checked)}
            className="w-4 h-4 rounded text-[var(--brand-dark)]"
          />
          <div>
            <p className="text-sm font-medium text-[var(--ink-950)]">Événement récurrent</p>
            <p className="text-xs text-[var(--ink-700)]">Ex: Chaque semaine, chaque mois</p>
          </div>
        </label>
        {formData.is_recurring && (
          <Input
            className="mt-2"
            placeholder="Ex: Chaque samedi, premier dimanche du mois..."
            value={formData.recurrence_rule}
            onChange={e => update('recurrence_rule', e.target.value)}
          />
        )}
      </div>

      {/* Agenda */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="font-semibold text-[var(--ink-950)]">Programme / Agenda</h3>
            <p className="text-xs text-[var(--ink-700)]">Optionnel - ajoutez les étapes de votre événement</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={addAgendaItem}>
            <Plus className="w-3 h-3" /> Ajouter
          </Button>
        </div>

        {errors.agenda && <p role="alert" className="mb-3 text-sm text-[var(--danger)]">{errors.agenda}</p>}
        {formData.agenda.length === 0 ? (
          <div className="text-center py-6 border-2 border-dashed border-[var(--line)] rounded-xl">
            <p className="text-sm text-[var(--ink-500)]">Aucune étape ajoutée</p>
          </div>
        ) : (
          <div className="space-y-3">
            {formData.agenda.map((item, i) => (
              <div key={i} className="bg-[var(--bg-muted)] rounded-xl p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <Input
                    placeholder={`Étape ${i + 1}: Titre`}
                    value={item.title}
                    onChange={e => updateAgendaItem(i, 'title', e.target.value)}
                    className="flex-1"
                  />
                  <button type="button" onClick={() => removeAgendaItem(i)} className="text-[var(--danger)] hover:text-[var(--danger)] p-1">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-[var(--ink-700)]">Début</span>
                    <Input
                      type="time"
                      value={item.start_time ?? ''}
                      onChange={e => updateAgendaItem(i, 'start_time', e.target.value)}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-[var(--ink-700)]">Fin <span className="text-[var(--ink-500)]">(optionnel)</span></span>
                    <Input
                      type="time"
                      value={item.end_time ?? ''}
                      onChange={e => updateAgendaItem(i, 'end_time', e.target.value)}
                    />
                  </label>
                </div>
                {item.start_time && (
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Durée de l’étape ${i + 1}`}>
                    {STEP_DURATIONS.map(({ minutes, label }) => {
                      const active = stepMinutes(item.start_time ?? '', item.end_time) === minutes
                      return <button key={minutes} type="button" aria-pressed={active}
                        onClick={() => updateAgendaItem(i, 'end_time', shiftHour(item.start_time ?? '', minutes))}
                        className={cn('min-h-8 rounded-full border px-3 text-xs font-semibold tabular-nums transition-colors',
                          active ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--forest-ink)]' : 'border-[var(--line-strong)] bg-white text-[var(--ink-800)] hover:bg-[var(--bg-muted)]')}>
                        {label}
                      </button>
                    })}
                  </div>
                )}
                <Input
                  placeholder="Description (optionnel)"
                  value={item.description ?? ''}
                  onChange={e => updateAgendaItem(i, 'description', e.target.value)}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
