'use client'

import { Input, Textarea } from '@/components/ui/Input'
import { fromAlgiersInput } from '@/lib/algiers-time'
import { PAYMENT_DEADLINES, deadlineLabel, paymentDeadline } from '@/lib/payment-deadline'
import type { CreateEventFormData, PricingType, PaymentMethod } from '@/types'

interface Props {
  formData: CreateEventFormData
  update: (key: keyof CreateEventFormData, value: unknown) => void
  errors: Record<string, string>
}

const PAYMENT_METHODS: { value: PaymentMethod; label: string; desc?: string }[] = [
  { value: 'cash', label: 'Espèces à l\'arrivée', desc: 'Paiement sur place' },
  { value: 'baridimob', label: 'BaridiMob', desc: 'CCP / BaridiMob' },
  { value: 'ccp', label: 'CCP', desc: 'Compte courant postal' },
  { value: 'bank_transfer', label: 'Virement bancaire', desc: 'RIB / IBAN' },
]

export function Step4Tickets({ formData, update, errors }: Props) {
  const togglePaymentMethod = (method: PaymentMethod) => {
    const current = formData.payment_methods ?? []
    const updated = current.includes(method)
      ? current.filter(m => m !== method)
      : [...current, method]
    update('payment_methods', updated)
  }

  const acceptsCash = formData.payment_methods?.includes('cash') ?? false
  const onlyCash = acceptsCash && formData.payment_methods.filter(m => m !== 'free').length === 1
  const due = formData.start_date ? paymentDeadline(fromAlgiersInput(formData.start_date), formData.payment_deadline_hours) : null

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl text-[var(--ink-950)] mb-1">Tickets & Capacité</h2>
        <p className="text-sm text-[var(--ink-700)]">Définissez le prix et le nombre de places.</p>
      </div>

      {/* Pricing type */}
      <div>
        <label className="text-sm font-medium text-[var(--ink-800)] mb-2 block">Type de prix</label>
        <div className="grid grid-cols-3 gap-3">
          {([
            { value: 'free' as PricingType, label: 'Gratuit' },
            { value: 'paid' as PricingType, label: 'Payant' },
            { value: 'deposit' as PricingType, label: 'Acompte' },
          ]).map(opt => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                update('pricing_type', opt.value)
                if (opt.value === 'free') update('payment_methods', ['free'])
              }}
              className={`p-3 rounded-xl border-2 text-center transition-colors ${
                formData.pricing_type === opt.value
                  ? 'border-[var(--brand)] bg-[var(--brand-light)]'
                  : 'border-[var(--line)] hover:border-[var(--line-strong)]'
              }`}
            >
              <span className="text-sm font-medium text-[var(--ink-950)]">{opt.label}</span>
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
              error={errors.price}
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
                error={errors.deposit_amount}
                placeholder="Ex: 200"
              />
            )}
          </div>

          <div>
            <p id="payment-methods-label" className="text-sm font-medium text-[var(--ink-800)] mb-2 block">
              Méthodes de paiement acceptées
            </p>
            {errors.payment_methods && <p role="alert" className="mb-2 text-xs text-[var(--danger)]">{errors.payment_methods}</p>}
            <div className="space-y-2" role="group" aria-labelledby="payment-methods-label">
              {PAYMENT_METHODS.map(method => (
                <label
                  key={method.value}
                  className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                    formData.payment_methods?.includes(method.value)
                      ? 'border-[var(--brand)] bg-[var(--brand-light)]'
                      : 'border-[var(--line)] hover:border-[var(--line-strong)]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={formData.payment_methods?.includes(method.value) ?? false}
                    onChange={() => togglePaymentMethod(method.value)}
                    className="rounded text-[var(--brand-dark)]"
                  />
                  <div>
                    <p className="text-sm font-medium text-[var(--ink-950)]">{method.label}</p>
                    {method.desc && <p className="text-xs text-[var(--ink-700)]">{method.desc}</p>}
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div>
            <p id="payment-deadline-label" className="mb-2 block text-sm font-medium text-[var(--ink-800)]">Quand payer ?</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby="payment-deadline-label">
              {[{ hours: null, label: onlyCash ? 'Sur place' : 'À tout moment' }, ...PAYMENT_DEADLINES].map(option => {
                const selected = (formData.payment_deadline_hours ?? null) === option.hours
                return <button key={option.label} type="button" role="radio" aria-checked={selected}
                  onClick={() => update('payment_deadline_hours', option.hours)}
                  className={`min-h-9 rounded-full border px-3.5 text-xs font-semibold transition-colors ${selected ? 'border-[var(--ink-950)] bg-[var(--ink-950)] text-white' : 'border-[var(--line-strong)] bg-white text-[var(--ink-800)] hover:bg-[var(--bg-muted)]'}`}>
                  {option.label}
                </button>
              })}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-700)]">
              {due ? <>Paiement attendu avant le <span className="font-semibold text-[var(--ink-950)]">{deadlineLabel(due)}</span>. Les inscrits qui n’ont pas réglé reçoivent un rappel la veille de cette limite.{acceptsCash ? ' Les espèces à l’arrivée restent possibles après la limite.' : ' Après cette limite, les nouvelles inscriptions se ferment.'}</>
                : formData.payment_deadline_hours ? 'Choisissez la date de la sortie pour voir la date limite.'
                : 'Les membres peuvent payer jusqu’au jour de la sortie.'}
            </p>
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
          error={errors.max_participants}
          placeholder="Laissez vide pour illimité"
        />
      </div>

      <label className="flex items-center gap-3 cursor-pointer p-3 bg-[var(--bg-muted)] rounded-xl">
        <input
          type="checkbox"
          checked={formData.waitlist_enabled}
          onChange={e => update('waitlist_enabled', e.target.checked)}
          className="rounded text-[var(--brand-dark)]"
        />
        <div>
          <p className="text-sm font-medium text-[var(--ink-950)]">Activer la liste d&apos;attente</p>
          <p className="text-xs text-[var(--ink-700)]">Les personnes supplémentaires rejoindront la liste d&apos;attente</p>
        </div>
      </label>
    </div>
  )
}
