'use client'

import { BadgeCheck, ShieldCheck, Lock, HeadphonesIcon } from 'lucide-react'
import { serviceCopy } from '@/lib/service-copy'

const features = [
  {
    icon: BadgeCheck,
    label: 'Accès organisateur approuvé',
    desc: serviceCopy.organizerAccess,
  },
  {
    icon: ShieldCheck,
    label: 'Paiement selon les instructions',
    desc: serviceCopy.payment,
  },
  {
    icon: Lock,
    label: 'Accès aux données limité',
    desc: serviceCopy.privacy,
  },
  {
    icon: HeadphonesIcon,
    label: 'Modération des événements',
    desc: serviceCopy.eventModeration,
  },
]

export function SafetySection() {
  return (
    <section className="page-shell pb-16">
      <div>
        <div className="mb-6">
          <h2 className="section-title">Votre sécurité, notre priorité</h2>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {features.map(feature => {
            const Icon = feature.icon
            return (
              <div
                key={feature.label}
                className="flex gap-4 rounded-[var(--radius-2xl)] bg-white p-5"
              >
                <div
                  className="mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[var(--brand-light)] text-[var(--brand-dark)]"
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.5} aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-[0.9375rem] font-bold text-[var(--ink-950)]">{feature.label}</h3>
                  <p className="mt-1.5 text-[0.8125rem] leading-[1.65] text-[var(--ink-700)]">{feature.desc}</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
