import { Metadata } from 'next'
import Link from 'next/link'
import { BadgeCheck, MapPin, BatteryCharging, Wallet, Flag, UsersRound, Backpack, Siren, ShieldCheck } from 'lucide-react'
import { serviceCopy } from '@/lib/service-copy'

export const metadata: Metadata = { title: 'Sécurité — Event DZ' }

const safetyTips = [
  {
    icon: BadgeCheck,
    title: 'Vérifiez l\'organisateur',
    desc: 'L’accès organisateur nécessite une approbation administrative après contact. Le badge de vérification est distinct de cet accès ; consultez aussi le profil et les informations de l’événement.',
  },
  {
    icon: MapPin,
    title: 'Informez un proche',
    desc: 'Avant une sortie nature ou voyage, partagez le lieu et l\'heure de l\'événement avec un ami ou proche.',
  },
  {
    icon: BatteryCharging,
    title: 'Gardez votre téléphone chargé',
    desc: 'Assurez-vous d\'avoir une batterie suffisante et une connexion. Pour les randonnées, téléchargez les cartes hors-ligne.',
  },
  {
    icon: Wallet,
    title: 'Vérifiez les instructions de paiement',
    desc: serviceCopy.payment,
  },
  {
    icon: Flag,
    title: 'Signalez les contenus suspects',
    desc: 'En cas d\'événement douteux, arnaque ou comportement inapproprié, utilisez le bouton "Signaler" immédiatement.',
  },
  {
    icon: UsersRound,
    title: 'Événements femmes uniquement',
    desc: 'La mention "Femmes" indique une restriction de participation déclarée pour l’événement. Elle ne garantit pas une vérification particulière de l’organisatrice.',
  },
  {
    icon: Backpack,
    title: 'Préparez-vous bien',
    desc: 'Lisez attentivement la liste "Quoi apporter" avant chaque événement outdoor ou voyage.',
  },
  {
    icon: Siren,
    title: 'En cas d\'urgence',
    desc: 'Contactez les services d’urgence de votre région et prévenez un proche. EventDZ n’est pas un service d’urgence.',
  },
]

export default function SafetyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-10 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--line)] bg-white">
          <ShieldCheck className="h-6 w-6 text-[var(--brand-dark)]" strokeWidth={1.5} aria-hidden="true" />
        </div>
        <h1 className="mb-2 mt-4 font-display text-[clamp(2rem,4vw,2.75rem)] leading-none text-[var(--ink-950)]">Votre sécurité</h1>
        <p className="mx-auto max-w-md text-[var(--ink-700)]">
          Quelques réflexes pour participer en confiance, avant et pendant chaque sortie.
        </p>
      </div>

      <div className="mb-10 grid gap-4 sm:grid-cols-2">
        {safetyTips.map(tip => (
          <div key={tip.title} className="rounded-[var(--radius-xl)] border border-[var(--line)] bg-white p-5">
            <tip.icon className="h-5 w-5 text-[var(--ink-700)]" strokeWidth={1.5} aria-hidden="true" />
            <h3 className="mb-2 mt-3 font-semibold text-[var(--ink-950)]">{tip.title}</h3>
            <p className="text-sm leading-relaxed text-[var(--ink-700)]">{tip.desc}</p>
          </div>
        ))}
      </div>

      <div className="rounded-[var(--radius-xl)] border border-[var(--line)] bg-[var(--bg-muted)] p-6 text-center">
        <h2 className="mb-2 text-lg font-semibold text-[var(--ink-950)]">Avant de participer</h2>
        <p className="mb-4 text-sm text-[var(--ink-700)]">
          {serviceCopy.refunds} {serviceCopy.support}
        </p>
        <Link
          href="/contact"
          className="inline-block rounded-xl bg-[var(--ink-950)] px-6 py-2.5 font-medium text-white transition-colors hover:bg-[var(--ink-800)]"
        >
          Consulter les options de contact
        </Link>
      </div>
    </div>
  )
}
