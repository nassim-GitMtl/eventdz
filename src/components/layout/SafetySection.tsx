'use client'

import { BadgeCheck, ShieldCheck, Lock, HeadphonesIcon } from 'lucide-react'
import { serviceCopy } from '@/lib/service-copy'

const features = [
  {
    icon: BadgeCheck,
    label: 'Accès organisateur approuvé',
    desc: serviceCopy.organizerAccess,
    color: 'rgba(27, 123, 115, 0.1)',
    iconColor: 'var(--accent)',
  },
  {
    icon: ShieldCheck,
    label: 'Paiement selon les instructions',
    desc: serviceCopy.payment,
    color: 'rgba(216, 109, 56, 0.1)',
    iconColor: 'var(--brand)',
  },
  {
    icon: Lock,
    label: 'Accès aux données limité',
    desc: serviceCopy.privacy,
    color: 'rgba(169, 118, 78, 0.1)',
    iconColor: '#7a5620',
  },
  {
    icon: HeadphonesIcon,
    label: 'Modération des événements',
    desc: serviceCopy.eventModeration,
    color: 'rgba(49, 111, 156, 0.1)',
    iconColor: '#2e6385',
  },
]

export function SafetySection() {
  return (
    <section className="px-4 pb-8 sm:px-6 md:px-10">
      <div className="border-t border-[var(--line)] py-10">
        <div className="mb-8 text-center">
          <p className="section-eyebrow mb-3">Confiance &amp; sécurité</p>
          <h2 className="section-title">Votre sécurité, notre priorité</h2>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {features.map(feature => {
            const Icon = feature.icon
            return (
              <div
                key={feature.label}
                className="flex gap-4 rounded-[var(--radius-xl)] border border-[var(--line)] bg-white/60 p-5 transition-shadow duration-200 hover:shadow-[var(--shadow-xs)]"
              >
                <div
                  className="mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-[var(--radius-md)]"
                  style={{ backgroundColor: feature.color }}
                >
                  <Icon className="h-5 w-5" style={{ color: feature.iconColor }} strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="text-[0.875rem] font-semibold text-[var(--ink-950)]">{feature.label}</h3>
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
