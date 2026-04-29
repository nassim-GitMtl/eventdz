'use client'

import Link from 'next/link'
import { useLocale } from '@/hooks/useLocale'

export function Footer() {
  const { t } = useLocale()

  return (
    <footer className="bg-gray-900 text-gray-300 px-4 py-12">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10">
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="flex items-center gap-2 mb-4">
              <span className="text-2xl">🎉</span>
              <span className="font-bold text-xl text-white">Event<span className="text-orange-400">DZ</span></span>
            </Link>
            <p className="text-sm text-gray-400 mb-4">
              La plateforme algérienne pour découvrir et créer des événements.
            </p>
            <div className="flex gap-3">
              {['📘', '📷', '💬', '🐦'].map((icon, i) => (
                <button key={i} className="w-8 h-8 rounded-lg bg-gray-800 hover:bg-gray-700 flex items-center justify-center text-sm transition-colors">
                  {icon}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-white mb-3">Plateforme</h4>
            <ul className="space-y-2 text-sm">
              <li><Link href="/explore" className="hover:text-white transition-colors">Explorer</Link></li>
              <li><Link href="/events/create" className="hover:text-white transition-colors">Créer un événement</Link></li>
              <li><Link href="/dashboard" className="hover:text-white transition-colors">Mon dashboard</Link></li>
              <li><Link href="/profile" className="hover:text-white transition-colors">Mon profil</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-white mb-3">Aide</h4>
            <ul className="space-y-2 text-sm">
              <li><Link href="/safety" className="hover:text-white transition-colors">Sécurité</Link></li>
              <li><Link href="/contact" className="hover:text-white transition-colors">Contact</Link></li>
              <li><Link href="/terms" className="hover:text-white transition-colors">Conditions</Link></li>
              <li><Link href="/privacy" className="hover:text-white transition-colors">Confidentialité</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-white mb-3">Wilayas populaires</h4>
            <ul className="space-y-2 text-sm">
              {['Alger', 'Oran', 'Constantine', 'Annaba', 'Béjaïa', 'Tizi Ouzou'].map(w => (
                <li key={w}>
                  <Link href={`/explore?wilaya=${w}`} className="hover:text-white transition-colors">{w}</Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-gray-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-gray-500">
          <p>© 2025 Event DZ. Fait avec ❤️ en Algérie 🇩🇿</p>
          <div className="flex gap-4">
            <Link href="/terms" className="hover:text-gray-300">Conditions</Link>
            <Link href="/privacy" className="hover:text-gray-300">Confidentialité</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
