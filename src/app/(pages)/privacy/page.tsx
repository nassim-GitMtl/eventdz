import { Metadata } from 'next'

export const metadata: Metadata = { title: 'Politique de confidentialité — Event DZ' }

export default function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-bold text-gray-900 mb-2">Politique de confidentialité</h1>
      <p className="text-gray-500 text-sm mb-8">Dernière mise à jour : Avril 2025</p>

      <div className="space-y-6">
        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-3">Données collectées</h2>
          <p className="text-gray-600 leading-relaxed">
            Nous collectons : nom, email, téléphone, photo de profil, localisation (wilaya), centres d&apos;intérêt, et données de participation aux événements. Ces données sont nécessaires au fonctionnement du service.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-3">Utilisation des données</h2>
          <ul className="list-disc list-inside space-y-2 text-gray-600">
            <li>Personnaliser votre expérience et recommandations</li>
            <li>Faciliter la communication avec les organisateurs</li>
            <li>Assurer la sécurité de la plateforme</li>
            <li>Améliorer nos services</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-3">Stockage et sécurité</h2>
          <p className="text-gray-600 leading-relaxed">
            Vos données sont stockées de manière sécurisée via Supabase avec chiffrement. Nous ne vendons jamais vos données à des tiers.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-3">Vos droits</h2>
          <p className="text-gray-600 leading-relaxed">
            Vous pouvez accéder, modifier ou supprimer vos données à tout moment depuis votre profil ou en nous contactant à <a href="mailto:privacy@event-dz.com" className="text-orange-500 hover:underline">privacy@event-dz.com</a>.
          </p>
        </section>
      </div>
    </div>
  )
}
