'use client'

import Link from 'next/link'
import { WILAYAS } from '@/data/wilayas'
import { useAuth } from '@/hooks/useAuth'
import { Logo } from '@/components/layout/Logo'

export function Footer() {
  const { isOrganizer } = useAuth()
  const selectedWilayas = ['Alger', 'Oran', 'Constantine', 'Annaba', 'Béjaïa', 'Tizi Ouzou']
    .map(name => WILAYAS.find(w => w.name_fr === name))
    .filter(Boolean)

  return (
    <footer className="mt-8 bg-[var(--forest)] text-[var(--forest-ink)] in-app:hidden">
      <div className="page-shell py-14">
        <div className="grid gap-10 md:grid-cols-[1.15fr_0.75fr_0.75fr_0.75fr]">

          {/* Brand column */}
          <div>
            <Link href="/" aria-label="EventDZ, accueil" className="mb-5 inline-flex">
              <Logo tone="light" />
            </Link>
            <p className="text-[0.875rem] leading-[1.75] text-[var(--forest-ink)]/70 max-w-[18rem]">
              Découvrez les événements publiés en Algérie et demandez à participer. La création est réservée aux organisateurs approuvés.
            </p>
          </div>

          {/* Platform */}
          <div>
            <h4 className="mb-4 text-sm font-semibold text-white">Plateforme</h4>
            <ul className="space-y-3 text-[0.875rem] text-[var(--forest-ink)]/70">
              {[
                { href: '/explore', label: 'Explorer les événements' },
                { href: isOrganizer ? '/events/create' : '/organizer-access', label: isOrganizer ? 'Créer un événement' : 'Devenir organisateur' },
                { href: '/dashboard', label: 'Mon dashboard' },
                { href: '/profile', label: 'Mon profil' },
              ].map(({ href, label }) => (
                <li key={href}>
                  <Link href={href} className="transition-colors hover:text-white">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="mb-4 text-sm font-semibold text-white">Aide & Légal</h4>
            <ul className="space-y-3 text-[0.875rem] text-[var(--forest-ink)]/70">
              {[
                { href: '/safety', label: 'Sécurité' },
                { href: '/contact', label: 'Contact' },
                { href: '/terms', label: "Conditions d'utilisation" },
                { href: '/privacy', label: 'Confidentialité' },
              ].map(({ href, label }) => (
                <li key={href}>
                  <Link href={href} className="transition-colors hover:text-white">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Popular wilayas */}
          <div>
            <h4 className="mb-4 text-sm font-semibold text-white">Explorer par wilaya</h4>
            <ul className="space-y-3 text-[0.875rem] text-[var(--forest-ink)]/70">
              {selectedWilayas.map(w => (
                <li key={w!.id}>
                  <Link href={`/explore?wilaya=${w!.id}`} className="transition-colors hover:text-white">
                    {w!.name_fr}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="page-shell flex flex-col items-center justify-between gap-2 py-5 sm:flex-row">
          <p className="text-[0.8125rem] text-[var(--forest-ink)]/60">
            © EventDZ · Des événements en Algérie
          </p>
          <div className="flex items-center gap-4 text-[0.8125rem] text-[var(--forest-ink)]/60">
            <Link href="/terms" className="transition-colors hover:text-white">Conditions</Link>
            <span className="opacity-30">·</span>
            <Link href="/privacy" className="transition-colors hover:text-white">Confidentialité</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
