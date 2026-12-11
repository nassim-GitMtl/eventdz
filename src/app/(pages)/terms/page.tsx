import { Metadata } from 'next'
import Link from 'next/link'
import { serviceCopy } from '@/lib/service-copy'

export const metadata: Metadata = {
  title: "Conditions d'utilisation — Event DZ",
}

export default function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-bold text-gray-900 mb-2">Conditions d&apos;utilisation</h1>
      <p className="text-gray-500 text-sm mb-8">Dernière mise à jour : 4 décembre 2026</p>

      <div className="prose prose-gray max-w-none space-y-6">
        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-3">1. Acceptation des conditions</h2>
          <p className="text-gray-600 leading-relaxed">
            En utilisant Event DZ, vous acceptez les présentes conditions d&apos;utilisation. Si vous n&apos;acceptez pas ces conditions, veuillez ne pas utiliser notre plateforme.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-3">2. Description du service</h2>
          <p className="text-gray-600 leading-relaxed">
            EventDZ permet de consulter des événements publiés en Algérie et de demander à y participer, selon leurs conditions. La création est réservée aux organisateurs approuvés.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-3">3. Compte utilisateur</h2>
          <ul className="list-disc list-inside space-y-2 text-gray-600">
            <li>Vous devez avoir au moins 16 ans pour créer un compte.</li>
            <li>Vous êtes responsable de la confidentialité de votre mot de passe.</li>
            <li>Les informations fournies doivent être exactes et à jour.</li>
            <li>Un seul compte par personne est autorisé.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-3">4. Règles de conduite</h2>
          <ul className="list-disc list-inside space-y-2 text-gray-600">
            <li>Respectez tous les participants et organisateurs.</li>
            <li>Ne publiez pas de contenu illégal, offensant ou trompeur.</li>
            <li>N&apos;utilisez pas la plateforme à des fins frauduleuses.</li>
            <li>Respectez les règles de chaque événement.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-3">5. Organisateurs d&apos;événements</h2>
          <p className="text-gray-600 leading-relaxed">
            Les organisateurs s&apos;engagent à : fournir des informations exactes, respecter leurs engagements envers les participants, gérer les paiements de manière transparente, et respecter les politiques d&apos;annulation annoncées.
            {' '}{serviceCopy.organizerAccess} {serviceCopy.eventModeration}
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-3">6. Paiements</h2>
          <p className="text-gray-600 leading-relaxed">
            {serviceCopy.payment} EventDZ permet de transmettre une preuve de paiement ; la plateforme ne traite pas elle-même le transfert d’argent. {serviceCopy.refunds}
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-3">7. Limitation de responsabilité</h2>
          <p className="text-gray-600 leading-relaxed">
            Event DZ n&apos;est pas responsable des dommages survenant lors des événements organisés sur la plateforme. Nous nous efforçons de vérifier les organisateurs, mais nous ne pouvons garantir la qualité de chaque événement.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-3">8. Contact</h2>
          <p className="text-gray-600">
            Consultez les options disponibles sur la <Link href="/contact" className="text-orange-500 hover:underline">page d’aide et de contact</Link>. {serviceCopy.support}
          </p>
        </section>
      </div>
    </div>
  )
}
