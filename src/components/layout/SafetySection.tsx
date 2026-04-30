'use client'

const features = [
  { icon: '✳️', label: 'Organisateurs vérifiés', desc: 'Des organisateurs contrôlés pour plus de confiance.' },
  { icon: '💳', label: 'Paiements sécurisés', desc: 'Transactions 100% sécurisées et protégées.' },
  { icon: '🔒', label: 'Données protégées', desc: 'Vos données personnelles restent confidentielles.' },
  { icon: '🎧', label: 'Assistance dédiée', desc: 'Une équipe à votre écoute 7j/7 en cas de besoin.' },
]

export function SafetySection() {
  return (
    <section className="px-6 pb-0 md:px-10">
      <div className="border-t border-[rgba(140,108,76,0.12)] py-8">
        <h2 className="mb-6 text-center font-display text-[2rem] leading-none text-[var(--ink-950)]">Votre sécurité, notre priorité</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {features.map(feature => (
            <div key={feature.label} className="flex gap-3 xl:border-r xl:border-[rgba(140,108,76,0.12)] xl:pr-4 xl:last:border-r-0">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[rgba(247,210,176,0.45)] text-lg">
                {feature.icon}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[var(--ink-950)]">{feature.label}</h3>
                <p className="mt-1 text-xs leading-6 text-[var(--ink-700)]">{feature.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
