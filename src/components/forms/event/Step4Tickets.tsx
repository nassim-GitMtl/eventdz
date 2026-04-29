'use client'

import { Input, Textarea } from '@/components/ui/Input'
import type { CreateEventFormData, PricingType, PaymentMethod } from '@/types'

interface Props {
  formData: CreateEventFormData
  update: (key: keyof CreateEventFormData, value: unknown) => void
  errors: Record<string, string>
}

const PAYMENT_METHODS: { value: PaymentMethod; label: string; icon: string; desc?: string }[] = [
  { value: 'cash', label: 'Espèces à l\'arrivée', icon: '💵', desc: 'Paiement sur place' },
  { value: 'baridimob', label: 'BaridiMob', icon: '📱', desc: 'CCP / BaridiMob' },
  { value: 'ccp', label: 'CCP', icon: '🏦', desc: 'Compte courant postal' },
  { value: 'bank_transfer', label: 'Virement bancaire', icon: '🏛', desc: 'RIB / IBAN' },
]

export function Step4Tickets({ formData, update, errors }: Props) {
  const togglePaymentMethod = (method: PaymentMethod) => {
    const current = formData.payment_methods ?? []
    const updated = current.includes(method)
      ? current.filter(m => m !== method)
      : [...current, method]
    update('payment_methods', updated)
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-gray-900 mb-1">🎟 Tickets & Capacité</h2>
        <p className="text-sm text-gray-500">Définissez le prix et le nombre de places.</p>
      </div>

      {/* Pricing type */}
      <div>
        <label className="text-sm font-medium text-gray-700 mb-2 block">Type de prix</label>
        <div className="grid grid-cols-3 gap-3">
          {([
            { value: 'free' as PricingType, label: 'Gratuit', icon: '🎁' },
            { value: 'paid' as PricingType, label: 'Payant', icon: '💰' },
            { value: 'deposit' as PricingType, label: 'Acompte', icon: '🤝' },
          ]).map(opt => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                update('pricing_type', opt.value)
                if (opt.value === 'free') update('payment_methods', ['free'])
              }}
              className={`p-3 rounded-xl border-2 text-center transition-all ${
                formData.pricing_type === opt.value
                  ? 'border-orange-400 bg-orange-50'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <span className="text-xl block mb-1">{opt.icon}</span>
              <span className="text-sm font-medium text-gray-900">{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {formData.pricing_type !== 'free' && (
        <>
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Prix (DZD)"
              type="number"
              min="0"
              value={formData.price || ''}
              onChange={e => update('price', Number(e.target.value))}
              placeholder="Ex: 500"
              required
            />
            {formData.pricing_type === 'deposit' && (
              <Input
                label="Montant de l'acompte (DZD)"
                type="number"
                min="0"
                value={formData.deposit_amount || ''}
                onChange={e => update('deposit_amount', Number(e.target.value))}
                placeholder="Ex: 200"
              />
            )}
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 mb-2 block">
              Méthodes de paiement acceptées
            </label>
            <div className="space-y-2">
              {PAYMENT_METHODS.map(method => (
                <label
                  key={method.value}
                  className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                    formData.payment_methods?.includes(method.value)
                      ? 'border-orange-400 bg-orange-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={formData.payment_methods?.includes(method.value) ?? false}
                    onChange={() => togglePaymentMethod(method.value)}
                    className="rounded text-orange-500"
                  />
                  <span className="text-xl">{method.icon}</span>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{method.label}</p>
                    {method.desc && <p className="text-xs text-gray-500">{method.desc}</p>}
                  </div>
                </label>
              ))}
            </div>
          </div>

          <Textarea
            label="Instructions de paiement"
            value={formData.payment_instructions}
            onChange={e => update('payment_instructions', e.target.value)}
            placeholder="Ex: Envoyez le paiement au CCP 000XXXX, puis uploadez la preuve..."
            rows={3}
          />
        </>
      )}

      {/* Capacity */}
      <div className="grid sm:grid-cols-2 gap-4">
        <Input
          label="Nombre maximum de participants"
          type="number"
          min="1"
          value={formData.max_participants ?? ''}
          onChange={e => update('max_participants', e.target.value ? Number(e.target.value) : null)}
          placeholder="Laissez vide pour illimité"
        />
      </div>

      <label className="flex items-center gap-3 cursor-pointer p-3 bg-gray-50 rounded-xl">
        <input
          type="checkbox"
          checked={formData.waitlist_enabled}
          onChange={e => update('waitlist_enabled', e.target.checked)}
          className="rounded text-orange-500"
        />
        <div>
          <p className="text-sm font-medium text-gray-900">Activer la liste d&apos;attente</p>
          <p className="text-xs text-gray-500">Les personnes supplémentaires rejoindront la liste d&apos;attente</p>
        </div>
      </label>
    </div>
  )
}
