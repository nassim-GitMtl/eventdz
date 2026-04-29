'use client'

import { useLocale } from '@/hooks/useLocale'

const steps = [
  { icon: '🔍', titleKey: 'step1Title' as const, descKey: 'step1Desc' as const, color: 'from-orange-400 to-orange-500' },
  { icon: '🤝', titleKey: 'step2Title' as const, descKey: 'step2Desc' as const, color: 'from-teal-400 to-teal-500' },
  { icon: '🎉', titleKey: 'step3Title' as const, descKey: 'step3Desc' as const, color: 'from-purple-400 to-purple-500' },
]

export function HowItWorksSection() {
  const { t } = useLocale()

  return (
    <section className="px-4 py-12 bg-white">
      <div className="max-w-4xl mx-auto text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">{t('howItWorks')}</h2>
        <p className="text-gray-500 mb-10">Simple, rapide et sécurisé.</p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
          {steps.map((step, i) => (
            <div key={i} className="flex flex-col items-center">
              <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${step.color} flex items-center justify-center text-3xl mb-4 shadow-lg`}>
                {step.icon}
              </div>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-6 h-6 rounded-full bg-gray-100 text-gray-500 text-xs font-bold flex items-center justify-center">
                  {i + 1}
                </span>
                <h3 className="font-bold text-gray-900">{t(step.titleKey)}</h3>
              </div>
              <p className="text-gray-500 text-sm">{t(step.descKey)}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
