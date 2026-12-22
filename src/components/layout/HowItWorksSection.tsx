'use client'

import { Search, Ticket, Smile, Share2 } from 'lucide-react'

const steps = [
  {
    number: '01',
    icon: Search,
    title: 'Découvrez',
    description: 'Consultez les événements publiés et filtrez par activité, wilaya ou date. Les disponibilités dépendent des annonces.',
  },
  {
    number: '02',
    icon: Ticket,
    title: 'Réservez',
    description: 'Demandez à participer. Selon l’événement, une approbation ou une preuve de paiement peut être nécessaire.',
  },
  {
    number: '03',
    icon: Smile,
    title: 'Participez',
    description: 'Présentez-vous au point de rendez-vous. Votre billet QR permet à l’organisateur d’enregistrer votre présence.',
  },
  {
    number: '04',
    icon: Share2,
    title: 'Organisez',
    description: 'Demandez un accès avec votre téléphone. Après contact et approbation par un administrateur, vous pourrez soumettre des événements à la modération.',
  },
]

export function HowItWorksSection() {
  return (
    <section className="px-4 pb-10 sm:px-6 md:px-10">
      <div className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white/70 px-6 py-10 shadow-[var(--shadow-xs)] sm:px-8 sm:py-12">

        <div className="mb-8">
          <h2 className="section-title">Comment ça marche</h2>
        </div>

        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => {
            const Icon = step.icon
            return (
              <div key={step.number} className="relative flex flex-col">
                {/* Connector line (desktop only) */}
                {i < steps.length - 1 && (
                  <div className="absolute left-[calc(100%+0px)] top-5 hidden h-px w-full max-w-[2rem] border-t border-dashed border-[var(--line-strong)] lg:block" style={{ left: 'calc(100% + 0.5rem)', width: 'calc(100% - 2.5rem)' }} />
                )}

                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--bg-muted)] text-[var(--ink-700)]">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.5} aria-hidden="true" />
                </div>

                <div className="mb-2 flex items-baseline gap-2">
                  <span className="text-sm tabular-nums text-[var(--ink-500)] select-none">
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
