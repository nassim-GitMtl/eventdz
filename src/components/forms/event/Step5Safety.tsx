'use client'

import { Plus } from 'lucide-react'
import { Input, Textarea } from '@/components/ui/Input'
import { packingItems, packingSuggestions, togglePackingItem } from '@/lib/packing'
import type { CreateEventFormData } from '@/types'

interface Props {
  formData: CreateEventFormData
  update: (key: keyof CreateEventFormData, value: unknown) => void
  errors: Record<string, string>
}

export function Step5Safety({ formData, update }: Props) {
  const month = formData.start_date ? Number(formData.start_date.slice(5, 7)) - 1 : null
  const suggestions = packingSuggestions(formData.category_id, month, formData.what_to_bring).slice(0, 10)
  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl text-[var(--ink-950)] mb-1">Règles & Sécurité</h2>
        <p className="text-sm text-[var(--ink-700)]">Définissez les conditions de participation.</p>
      </div>

      {/* Gender restriction */}
      <div>
        <label className="text-sm font-medium text-[var(--ink-800)] mb-2 block">Restriction de genre</label>
        <div className="grid grid-cols-3 gap-3">
          {[
            { value: 'any', label: 'Tous' },
            { value: 'female', label: 'Femmes seulement' },
            { value: 'male', label: 'Hommes seulement' },
          ].map(opt => (
            <button
              key={opt.value}
              type="button"
              onClick={() => update('gender_restriction', opt.value)}
              className={`p-3 rounded-xl border-2 text-center text-sm transition-colors ${
                formData.gender_restriction === opt.value
                  ? 'border-[var(--brand)] bg-[var(--brand-light)] text-[var(--brand-dark)] font-medium'
                  : 'border-[var(--line)] text-[var(--ink-800)] hover:border-[var(--line-strong)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Age restriction */}
      <div className="grid sm:grid-cols-2 gap-4">
        <Input
          label="Âge minimum"
          type="number"
          min="0"
          max="100"
          value={formData.min_age ?? ''}
          onChange={e => update('min_age', e.target.value ? Number(e.target.value) : null)}
          placeholder="Aucune limite"
        />
        <Input
          label="Âge maximum"
          type="number"
          min="0"
          max="100"
          value={formData.max_age ?? ''}
          onChange={e => update('max_age', e.target.value ? Number(e.target.value) : null)}
          placeholder="Aucune limite"
        />
      </div>

      {/* Toggles */}
      <div className="space-y-2">
        {[
          { key: 'is_family_friendly', label: 'Adapté aux familles', desc: 'Convient aux enfants' },
          { key: 'is_women_only', label: 'Réservé aux femmes', desc: 'Participation réservée aux femmes' },
          { key: 'requires_approval', label: 'Approbation requise', desc: 'Vous validez chaque demande' },
          { key: 'requires_emergency_contact', label: 'Contact d\'urgence requis', desc: 'Recommandé pour les sorties nature' },
        ].map(toggle => (
          <label key={toggle.key} className="flex items-center gap-3 cursor-pointer p-3 bg-[var(--bg-muted)] rounded-xl hover:bg-[var(--bg-muted)] transition-colors">
            <input
              type="checkbox"
              checked={formData[toggle.key as keyof CreateEventFormData] as boolean ?? false}
              onChange={e => update(toggle.key as keyof CreateEventFormData, e.target.checked)}
              className="w-4 h-4 rounded text-[var(--brand-dark)]"
            />
            <div>
              <p className="text-sm font-medium text-[var(--ink-950)]">{toggle.label}</p>
              <p className="text-xs text-[var(--ink-700)]">{toggle.desc}</p>
            </div>
          </label>
        ))}
      </div>

      <div className="space-y-2">
        <Textarea
          label="Quoi apporter"
          value={formData.what_to_bring}
          onChange={e => update('what_to_bring', e.target.value)}
          placeholder="Un objet par ligne, ou touchez les suggestions ci-dessous"
          rows={Math.min(8, Math.max(3, packingItems(formData.what_to_bring).length + 1))}
          hint="Les participants le verront comme une liste à cocher."
        />
        {suggestions.length > 0 && <div>
          <p className="mb-2 text-xs font-medium text-[var(--ink-700)]">Suggestions pour cette sortie</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map(item => <button key={item} type="button" onClick={() => update('what_to_bring', togglePackingItem(formData.what_to_bring, item))}
              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-dashed border-[var(--line-strong)] bg-white px-3 text-xs font-medium text-[var(--ink-800)] transition-colors hover:border-[var(--ink-500)] hover:bg-[var(--bg-muted)]">
              <Plus className="h-3 w-3 text-[var(--ink-500)]" aria-hidden="true" />{item}
            </button>)}
          </div>
        </div>}
      </div>

      <Textarea
        label="Règles de l'événement"
        value={formData.rules}
        onChange={e => update('rules', e.target.value)}
        placeholder="Ex: Respect des autres participants, ponctualité obligatoire, pas d'alcool..."
        rows={3}
      />

      <Textarea
        label="Politique d'annulation"
        value={formData.cancellation_policy}
        onChange={e => update('cancellation_policy', e.target.value)}
        placeholder="Ex: Remboursement complet si annulation 48h avant..."
        rows={2}
      />

      <Textarea
        label="Notes de sécurité"
        value={formData.safety_notes}
        onChange={e => update('safety_notes', e.target.value)}
        placeholder="Ex: Attention terrain escarpé, prévoir équipement de sécurité..."
        rows={2}
      />

      <Textarea
        label="Ce qui est inclus"
        value={formData.what_is_included}
        onChange={e => update('what_is_included', e.target.value)}
        placeholder="Ex: Guide accompagnateur, transport, repas, photos..."
        rows={2}
      />
    </div>
  )
}
