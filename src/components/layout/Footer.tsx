'use client'

import Link from 'next/link'
import { WILAYAS } from '@/data/wilayas'
import { useAuth } from '@/hooks/useAuth'
import { Compass } from 'lucide-react'

export function Footer() {
  const { isOrganizer } = useAuth()
  const selectedWilayas = ['Alger', 'Oran', 'Constantine', 'Annaba', 'Béjaïa', 'Tizi Ouzou']
    .map(name => WILAYAS.find(w => w.name_fr === name))
    .filter(Boolean)

  return (
    <footer className="mt-8 bg-[#16202a] text-[#e2d5c0]">
      <div className="page-shell py-14">
        <div className="grid gap-10 md:grid-cols-[1.15fr_0.75fr_0.75fr_0.75fr]">

          {/* Brand column */}
          <div>
            <Link href="/" className="inline-flex items-center gap-3 mb-5">
              <Compass className="h-7 w-7 text-[#e0ad8b]" strokeWidth={1.5} />
              <span className="font-display text-[1.6rem] text-white tracking-tight">
                Event<span className="text-[#e88c52]">DZ</span>
              </span>
            </Link>
            <p className="text-[0.875rem] leading-[1.75] text-[#a89882] max-w-[18rem]">
              Découvrez les événements publiés en Algérie et demandez à participer. La création est réservée aux organisateurs approuvés.
            </p>
          </div>

          {/* Platform */}
          <div>
            <h4 className="text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-[#e8dcc9] mb-4">Plateforme</h4>
            <ul className="space-y-3 text-[0.875rem] text-[#a89882]">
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
            <h4 className="text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-[#e8dcc9] mb-4">Aide & Légal</h4>
            <ul className="space-y-3 text-[0.875rem] text-[#a89882]">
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
            <h4 className="text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-[#e8dcc9] mb-4">Explorer par wilaya</h4>
            <ul className="space-y-3 text-[0.875rem] text-[#a89882]">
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

      <div className="border-t border-white/8">
        <div className="page-shell flex flex-col items-center justify-between gap-2 py-5 sm:flex-row">
          <p className="text-[0.8125rem] text-[#b5ada4]">
            © EventDZ · Des événements en Algérie
          </p>
          <div className="flex items-center gap-4 text-[0.8125rem] text-[#b5ada4]">
            <Link href="/terms" className="transition-colors hover:text-[#e8dcc9]">Conditions</Link>
            <span className="opacity-30">·</span>
            <Link href="/privacy" className="transition-colors hover:text-[#e8dcc9]">Confidentialité</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
