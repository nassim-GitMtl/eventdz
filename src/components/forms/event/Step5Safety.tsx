'use client'

import { Input, Textarea } from '@/components/ui/Input'
import type { CreateEventFormData } from '@/types'

interface Props {
  formData: CreateEventFormData
  update: (key: keyof CreateEventFormData, value: unknown) => void
  errors: Record<string, string>
}

export function Step5Safety({ formData, update, errors }: Props) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-gray-900 mb-1">🛡 Règles & Sécurité</h2>
        <p className="text-sm text-gray-500">Définissez les conditions de participation.</p>
      </div>

      {/* Gender restriction */}
      <div>
        <label className="text-sm font-medium text-gray-700 mb-2 block">Restriction de genre</label>
        <div className="grid grid-cols-3 gap-3">
          {[
            { value: 'any', label: 'Tous', icon: '👥' },
            { value: 'female', label: 'Femmes seulement', icon: '👩' },
            { value: 'male', label: 'Hommes seulement', icon: '👨' },
          ].map(opt => (
            <button
              key={opt.value}
              type="button"
              onClick={() => update('gender_restriction', opt.value)}
              className={`p-3 rounded-xl border-2 text-center text-sm transition-all ${
                formData.gender_restriction === opt.value
                  ? 'border-orange-400 bg-orange-50 text-orange-700 font-medium'
                  : 'border-gray-200 text-gray-700 hover:border-gray-300'
              }`}
            >
              <span className="text-xl block mb-1">{opt.icon}</span>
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
          { key: 'is_family_friendly', label: '👨‍👩‍👧 Adapté aux familles', desc: 'Convient aux enfants' },
          { key: 'is_women_only', label: '👩 Réservé aux femmes', desc: 'Participation réservée aux femmes' },
          { key: 'requires_approval', label: '✅ Approbation requise', desc: 'Vous validez chaque demande' },
          { key: 'requires_emergency_contact', label: '📞 Contact d\'urgence requis', desc: 'Recommandé pour les sorties nature' },
        ].map(toggle => (
          <label key={toggle.key} className="flex items-center gap-3 cursor-pointer p-3 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors">
            <input
              type="checkbox"
              checked={formData[toggle.key as keyof CreateEventFormData] as boolean ?? false}
              onChange={e => update(toggle.key as keyof CreateEventFormData, e.target.checked)}
              className="w-4 h-4 rounded text-orange-500"
            />
            <div>
              <p className="text-sm font-medium text-gray-900">{toggle.label}</p>
              <p className="text-xs text-gray-500">{toggle.desc}</p>
            </div>
          </label>
        ))}
      </div>

      <Textarea
        label="Quoi apporter"
        value={formData.what_to_bring}
        onChange={e => update('what_to_bring', e.target.value)}
        placeholder="Ex: Chaussures de randonnée, eau (1.5L min), repas, crème solaire..."
        rows={3}
      />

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
