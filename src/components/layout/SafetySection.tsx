'use client'

import { useLocale } from '@/hooks/useLocale'

const features = [
  { icon: '✅', label: 'Organisateurs vérifiés' },
  { icon: '🛡️', label: 'Modération active' },
  { icon: '📞', label: 'Contact d\'urgence' },
  { icon: '🔒', label: 'Paiements sécurisés' },
  { icon: '👮', label: 'Signalement facile' },
  { icon: '💬', label: 'Chat sécurisé' },
]

export function SafetySection() {
  const { t } = useLocale()

  return (
    <section className="px-4 py-12 bg-gradient-to-br from-teal-50 to-green-50">
      <div className="max-w-4xl mx-auto text-center">
        <span className="text-4xl mb-4 block">🔰</span>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">{t('safetyTitle')}</h2>
        <p className="text-gray-500 mb-8 max-w-lg mx-auto">{t('safetyDesc')}</p>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {features.map((f, i) => (
            <div key={i} className="bg-white rounded-2xl p-4 flex items-center gap-3 shadow-sm border border-green-100">
              <span className="text-2xl">{f.icon}</span>
              <span className="text-sm font-medium text-gray-700">{f.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
