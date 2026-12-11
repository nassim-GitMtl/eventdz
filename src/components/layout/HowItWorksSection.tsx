'use client'

import { Search, Ticket, Smile, Share2 } from 'lucide-react'

const steps = [
  {
    number: '01',
    icon: Search,
    title: 'Découvrez',
    description: 'Consultez les événements publiés et filtrez par activité, wilaya ou date. Les disponibilités dépendent des annonces.',
    color: 'rgba(216, 109, 56, 0.1)',
    iconColor: 'var(--brand)',
  },
  {
    number: '02',
    icon: Ticket,
    title: 'Réservez',
    description: 'Demandez à participer. Selon l’événement, une approbation ou une preuve de paiement peut être nécessaire.',
    color: 'rgba(27, 123, 115, 0.1)',
    iconColor: 'var(--accent)',
  },
  {
    number: '03',
    icon: Smile,
    title: 'Participez',
    description: 'Vivez pleinement l\'expérience. Rencontrez, explorez, créez des souvenirs.',
    color: 'rgba(169, 118, 78, 0.12)',
    iconColor: '#8a6030',
  },
  {
    number: '04',
    icon: Share2,
    title: 'Organisez',
    description: 'Demandez un accès avec votre téléphone. Après contact et approbation par un administrateur, vous pourrez soumettre des événements à la modération.',
    color: 'rgba(49, 111, 156, 0.1)',
    iconColor: '#2e6385',
  },
]

export function HowItWorksSection() {
  return (
    <section className="px-4 pb-10 sm:px-6 md:px-10">
      <div className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white/70 px-6 py-10 shadow-[var(--shadow-xs)] sm:px-8 sm:py-12">

        <div className="mb-10 text-center">
          <p className="section-eyebrow mb-3">Simple &amp; rapide</p>
          <h2 className="section-title">Comment ça marche</h2>
        </div>

        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => {
            const Icon = step.icon
            return (
              <div key={step.number} className="relative flex flex-col">
                {/* Connector line (desktop only) */}
                {i < steps.length - 1 && (
                  <div className="absolute left-[calc(100%+0px)] top-[22px] hidden h-px w-full max-w-[2rem] border-t border-dashed border-[var(--line-strong)] lg:block" style={{ left: 'calc(100% + 0.5rem)', width: 'calc(100% - 2.5rem)' }} />
                )}

                <div
                  className="mb-4 flex h-11 w-11 items-center justify-center rounded-[var(--radius-lg)]"
                  style={{ backgroundColor: step.color }}
                >
                  <Icon className="h-5 w-5" style={{ color: step.iconColor }} strokeWidth={1.75} />
                </div>

                <div className="mb-2 flex items-baseline gap-2">
                  <span className="font-display text-[2.5rem] leading-none text-[var(--line-strong)] select-none">
                    {step.number}
                  </span>
                  <h3 className="text-[0.9375rem] font-semibold text-[var(--ink-950)]">{step.title}</h3>
                </div>

                <p className="text-[0.8125rem] leading-[1.7] text-[var(--ink-700)]">
                  {step.description}
                </p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
