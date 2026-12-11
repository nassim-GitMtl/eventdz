import { Metadata } from 'next'
import Link from 'next/link'
import { serviceCopy } from '@/lib/service-copy'

export const metadata: Metadata = { title: 'Sécurité — Event DZ' }

const safetyTips = [
  {
    icon: '✅',
    title: 'Vérifiez l\'organisateur',
    desc: 'L’accès organisateur nécessite une approbation administrative après contact. Le badge de vérification est distinct de cet accès ; consultez aussi le profil et les informations de l’événement.',
  },
  {
    icon: '📍',
    title: 'Informez un proche',
    desc: 'Avant une sortie nature ou voyage, partagez le lieu et l\'heure de l\'événement avec un ami ou proche.',
  },
  {
    icon: '📞',
    title: 'Gardez votre téléphone chargé',
    desc: 'Assurez-vous d\'avoir une batterie suffisante et une connexion. Pour les randonnées, téléchargez les cartes hors-ligne.',
  },
  {
    icon: '💰',
    title: 'Vérifiez les instructions de paiement',
    desc: serviceCopy.payment,
  },
  {
    icon: '🚫',
    title: 'Signalez les contenus suspects',
    desc: 'En cas d\'événement douteux, arnaque ou comportement inapproprié, utilisez le bouton "Signaler" immédiatement.',
  },
  {
    icon: '👩',
    title: 'Événements femmes uniquement',
    desc: 'La mention "Femmes" indique une restriction de participation déclarée pour l’événement. Elle ne garantit pas une vérification particulière de l’organisatrice.',
  },
  {
    icon: '🎒',
    title: 'Préparez-vous bien',
    desc: 'Lisez attentivement la liste "Quoi apporter" avant chaque événement outdoor ou voyage.',
  },
  {
    icon: '🆘',
    title: 'En cas d\'urgence',
    desc: 'Contactez les services d’urgence de votre région et prévenez un proche. EventDZ n’est pas un service d’urgence.',
  },
]

export default function SafetyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <div className="text-center mb-10">
        <span className="text-5xl">🔰</span>
        <h1 className="text-3xl font-bold text-gray-900 mt-4 mb-2">Votre sécurité</h1>
        <p className="text-gray-500 max-w-md mx-auto">
          Event DZ fait de votre sécurité une priorité absolue. Voici nos conseils pour participer en toute confiance.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4 mb-10">
        {safetyTips.map((tip, i) => (
          <div key={i} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <span className="text-3xl">{tip.icon}</span>
            <h3 className="font-bold text-gray-900 mt-3 mb-2">{tip.title}</h3>
            <p className="text-sm text-gray-600 leading-relaxed">{tip.desc}</p>
          </div>
        ))}
      </div>

      <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center">
        <h2 className="font-bold text-red-800 text-lg mb-2">Avant de participer</h2>
        <p className="text-red-700 text-sm mb-4">
          {serviceCopy.refunds} {serviceCopy.support}
        </p>
        <Link
          href="/contact"
          className="inline-block bg-red-600 hover:bg-red-700 text-white font-medium px-6 py-2.5 rounded-xl transition-colors"
        >
          Consulter les options de contact
        </Link>
      </div>
    </div>
  )
}
