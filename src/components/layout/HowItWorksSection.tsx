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
    <section className="page-shell pb-14">
      <div className="rounded-[var(--radius-3xl)] bg-[var(--forest)] px-6 py-10 text-[var(--forest-ink)] sm:px-10 sm:py-14">

        <div className="mb-10">
          <h2 className="section-title !text-white">Comment ça marche</h2>
        </div>

        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => {
            const Icon = step.icon
            return (
              <div key={step.number} className="relative flex flex-col">
                {/* Connector line (desktop only) */}
                {i < steps.length - 1 && (
                  <div aria-hidden="true" className="absolute start-14 end-2 top-5 hidden border-t border-dashed border-white/20 lg:block" />
                )}

                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand)] text-[var(--brand-ink)]">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.5} aria-hidden="true" />
                </div>

                <div className="mb-2 flex items-baseline gap-2">
                  <span className="text-sm font-semibold tabular-nums text-[var(--brand)] select-none">
                    {step.number}
                  </span>
                  <h3 className="text-[1.0625rem] font-bold text-white">{step.title}</h3>
                </div>

                <p className="text-[0.875rem] leading-[1.7] text-[var(--forest-ink)]/80">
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
