'use client'

import Link from 'next/link'
import { WILAYAS } from '@/data/wilayas'

export function Footer() {
  const popularWilayas = ['Alger', 'Oran', 'Constantine', 'Annaba', 'Béjaïa', 'Tizi Ouzou']
    .map(name => WILAYAS.find(w => w.name_fr === name))
    .filter(Boolean)

  return (
    <footer className="mt-6 bg-[#17242a] text-[#e8dcc9]">
      <div className="page-shell py-14">
        <div className="grid gap-10 md:grid-cols-[1.1fr_0.8fr_0.8fr_0.8fr]">
          <div>
            <Link href="/" className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#cd5e31,#f0ad6e)] text-white shadow-[0_16px_32px_rgba(216,109,56,0.24)]">
                ✦
              </div>
              <span className="font-display text-[1.65rem] text-white">Event<span className="text-[#f1a55d]">DZ</span></span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-7 text-[#bba998]">
              La plateforme algérienne pour découvrir, créer et rejoindre des événements avec plus de chaleur, de clarté et de confiance.
            </p>
            <div className="mt-6 flex gap-2">
              {[
                { icon: '📘', label: 'Facebook' },
                { icon: '📷', label: 'Instagram' },
                { icon: '💬', label: 'WhatsApp' },
                { icon: '🐦', label: 'Twitter' },
              ].map(({ icon, label }) => (
                <button
                  key={label}
                  aria-label={label}
                  className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/8 bg-white/6 text-sm transition-all hover:-translate-y-0.5 hover:bg-white/10"
                >
                  {icon}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold uppercase tracking-[0.18em] text-[#f5ecdf]">Plateforme</h4>
            <ul className="mt-4 space-y-3 text-sm text-[#bba998]">
              {[
                { href: '/explore', label: 'Explorer les événements' },
                { href: '/events/create', label: 'Créer un événement' },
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

          <div>
            <h4 className="text-sm font-semibold uppercase tracking-[0.18em] text-[#f5ecdf]">Aide & Légal</h4>
            <ul className="mt-4 space-y-3 text-sm text-[#bba998]">
              {[
                { href: '/safety', label: 'Sécurité' },
                { href: '/contact', label: 'Contact' },
                { href: '/terms', label: 'Conditions d\'utilisation' },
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

          <div>
            <h4 className="text-sm font-semibold uppercase tracking-[0.18em] text-[#f5ecdf]">Wilayas populaires</h4>
            <ul className="mt-4 space-y-3 text-sm text-[#bba998]">
              {popularWilayas.map(w => (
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
        <div className="page-shell flex flex-col items-center justify-between gap-3 py-5 sm:flex-row">
          <p className="text-sm text-[#8f8174]">
            © 2025 Event DZ — Fait avec ❤️ en Algérie 🇩🇿
          </p>
          <div className="flex items-center gap-4 text-sm text-[#8f8174]">
            <Link href="/terms" className="transition-colors hover:text-[#f5ecdf]">Conditions</Link>
            <span className="text-white/14">·</span>
            <Link href="/privacy" className="transition-colors hover:text-[#f5ecdf]">Confidentialité</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
