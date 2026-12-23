'use client'

import { algiersInputNow } from '@/lib/algiers-time'
import { Plus, Trash2 } from 'lucide-react'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import type { CreateEventFormData } from '@/types'

interface Props {
  formData: CreateEventFormData
  update: (key: keyof CreateEventFormData, value: unknown) => void
  errors: Record<string, string>
}

export function Step2DateTime({ formData, update, errors }: Props) {
  const addAgendaItem = () => {
    update('agenda', [...formData.agenda, {
      title: '',
      description: null,
      start_time: '',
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
        <h2 className="font-display text-xl text-[var(--ink-950)] mb-1">Date & Horaire</h2>
        <p className="text-sm text-[var(--ink-700)]">Quand se déroule votre événement ?</p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <Input
          label="Début (heure d’Algérie)"
          type="datetime-local"
          value={formData.start_date}
          onChange={e => update('start_date', e.target.value)}
          error={errors.start_date}
          required
          min={algiersInputNow()}
        />
        <Input
          label="Fin (heure d’Algérie)"
          type="datetime-local"
          value={formData.end_date}
          onChange={e => update('end_date', e.target.value)}
          error={errors.end_date}
          required
          min={formData.start_date || algiersInputNow()}
        />
      </div>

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
                  <button type="button" onClick={() => removeAgendaItem(i)} className="text-[#a43226] hover:text-[#a43226] p-1">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="time"
                    placeholder="Début"
                    value={item.start_time}
                    onChange={e => updateAgendaItem(i, 'start_time', e.target.value)}
                  />
                  <Input
                    type="time"
                    placeholder="Fin (optionnel)"
                    value={item.end_time ?? ''}
                    onChange={e => updateAgendaItem(i, 'end_time', e.target.value)}
                  />
                </div>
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
