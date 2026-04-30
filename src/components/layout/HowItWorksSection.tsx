'use client'

const steps = [
  {
    icon: '🔎',
    title: 'Découvrez',
    description: 'Trouvez des événements près de chez vous.',
  },
  {
    icon: '🎟️',
    title: 'Réservez',
    description: 'Réservez votre place en quelques clics.',
  },
  {
    icon: '🕺',
    title: 'Participez',
    description: 'Profitez pleinement de l’événement.',
  },
  {
    icon: '📲',
    title: 'Partagez',
    description: 'Partagez vos moments et inspirez les autres.',
  },
]

export function HowItWorksSection() {
  return (
    <section className="px-6 pb-10 md:px-10">
      <div className="rounded-[26px] border border-[rgba(140,108,76,0.12)] bg-white/80 p-6 shadow-[0_12px_30px_rgba(69,49,27,0.05)]">
        <h2 className="mb-6 text-center font-display text-[2rem] leading-none text-[var(--ink-950)]">Comment ça marche</h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {steps.map((step) => (
            <div key={step.title} className="text-center">
              <div className="mx-auto mb-4 flex h-[72px] w-[72px] items-center justify-center rounded-full bg-[radial-gradient(circle_at_top,rgba(247,210,176,0.9),rgba(255,247,239,0.95))] text-3xl shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                {step.icon}
              </div>
              <h3 className="text-sm font-semibold text-[var(--ink-950)]">{step.title}</h3>
              <p className="mx-auto mt-2 max-w-[13rem] text-xs leading-6 text-[var(--ink-700)]">{step.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
