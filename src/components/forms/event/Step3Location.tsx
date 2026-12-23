'use client'

import { Input, Select } from '@/components/ui/Input'
import { WILAYAS, MAJOR_CITIES } from '@/data/wilayas'
import type { CreateEventFormData } from '@/types'

interface Props {
  formData: CreateEventFormData
  update: (key: keyof CreateEventFormData, value: unknown) => void
  errors: Record<string, string>
}

export function Step3Location({ formData, update, errors }: Props) {
  const filteredCities = MAJOR_CITIES.filter(c => c.wilaya_id === formData.wilaya_id)

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl text-[var(--ink-950)] mb-1">Lieu</h2>
        <p className="text-sm text-[var(--ink-700)]">Où se déroule votre événement ?</p>
      </div>

      {/* Online toggle */}
      <div>
        <label className="flex items-center gap-3 cursor-pointer p-3 rounded-xl bg-[var(--bg-muted)] border border-[var(--line)]">
          <input
            type="checkbox"
            checked={formData.is_online}
            onChange={e => update('is_online', e.target.checked)}
            className="w-4 h-4 rounded text-[var(--ink-500)]"
          />
          <div>
            <p className="text-sm font-medium text-[var(--ink-950)]">Événement en ligne</p>
            <p className="text-xs text-[var(--ink-700)]">Zoom, Google Meet, Discord, etc.</p>
          </div>
        </label>
        {formData.is_online && (
          <Input
            className="mt-2"
            label="Lien de connexion"
            placeholder="https://meet.google.com/..."
            value={formData.online_link}
            onChange={e => update('online_link', e.target.value)}
            error={errors.online_link}
          />
        )}
      </div>

      {!formData.is_online && (
        <>
          <Select
            label="Wilaya"
            value={formData.wilaya_id ?? ''}
            onChange={e => {
              update('wilaya_id', e.target.value ? Number(e.target.value) : null)
              update('city_id', null)
            }}
            error={errors.wilaya_id}
            options={WILAYAS.map(w => ({ value: w.id, label: `${w.code} - ${w.name_fr}` }))}
            placeholder="Sélectionner une wilaya"
            required
          />

          {filteredCities.length > 0 && (
            <Select
              label="Commune"
              value={formData.city_id ?? ''}
              onChange={e => update('city_id', e.target.value ? Number(e.target.value) : null)}
              options={filteredCities.map(c => ({ value: c.id, label: c.name_fr }))}
              placeholder="Sélectionner une commune"
            />
          )}

          <Input
            label="Adresse complète"
            value={formData.address}
            onChange={e => update('address', e.target.value)}
            placeholder="Rue, numéro, quartier..."
          />

          <Input
            label="Point de rendez-vous"
            value={formData.meeting_point}
            onChange={e => update('meeting_point', e.target.value)}
            placeholder="Ex: Devant la gare centrale, parking du parc..."
          />

          <Input
            label="Lien Google Maps (optionnel)"
            value={formData.maps_link}
            onChange={e => update('maps_link', e.target.value)}
            placeholder="https://maps.google.com/..."
            type="url"
          />
        </>
      )}
    </div>
  )
}
