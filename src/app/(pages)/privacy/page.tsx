import { Metadata } from 'next'
import Link from 'next/link'
import { serviceCopy } from '@/lib/service-copy'

export const metadata: Metadata = { title: 'Politique de confidentialité — Event DZ' }

export default function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-bold text-gray-900 mb-2">Politique de confidentialité</h1>
      <p className="text-gray-500 text-sm mb-8">Dernière mise à jour : 4 décembre 2026</p>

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
            Les données de l’application sont hébergées via Supabase. Votre profil public expose notamment votre nom, votre photo et votre biographie, mais pas votre email ou votre téléphone. {serviceCopy.privacy} Les preuves de paiement sont privées et accessibles au participant concerné et aux personnes autorisées à les examiner.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-3">Vos droits</h2>
          <p className="text-gray-600 leading-relaxed">
            Vous pouvez consulter et modifier les informations proposées sur votre profil. La suppression de compte en libre-service n’est pas disponible actuellement. Pour les options de contact concernant vos données, consultez la <Link href="/contact" className="text-orange-500 hover:underline">page d’aide et de contact</Link>.
          </p>
        </section>
      </div>
    </div>
  )
}
