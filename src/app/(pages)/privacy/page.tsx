import { Metadata } from 'next'
import Link from 'next/link'
import { serviceCopy } from '@/lib/service-copy'

export const metadata: Metadata = { title: 'Politique de confidentialité — Event DZ' }

export default function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="section-title-lg mb-3">Politique de confidentialité</h1>
      <p className="mb-8 text-sm text-[var(--ink-500)]">Dernière mise à jour : 30 décembre 2026</p>

      <div className="space-y-8 rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-6 sm:p-8">
        <section>
          <h2 className="mb-3 font-display text-[1.375rem] text-[var(--ink-950)]">Données collectées</h2>
          <p className="text-[var(--ink-700)] leading-relaxed">
            Nous collectons : nom, email, téléphone, photo de profil, localisation (wilaya), centres d&apos;intérêt, et données de participation aux événements. Ces données sont nécessaires au fonctionnement du service.
          </p>
        </section>

        <section>
          <h2 className="mb-3 font-display text-[1.375rem] text-[var(--ink-950)]">Utilisation des données</h2>
          <ul className="list-disc list-inside space-y-2 text-[var(--ink-700)]">
            <li>Personnaliser votre expérience et recommandations</li>
            <li>Faciliter la communication avec les organisateurs</li>
            <li>Assurer la sécurité de la plateforme</li>
            <li>Améliorer nos services</li>
          </ul>
        </section>

        <section>
          <h2 className="mb-3 font-display text-[1.375rem] text-[var(--ink-950)]">Stockage et sécurité</h2>
          <p className="text-[var(--ink-700)] leading-relaxed">
            Les données de l’application sont hébergées via Supabase. Votre profil public expose notamment votre nom, votre photo et votre biographie, mais pas votre email ou votre téléphone. {serviceCopy.privacy} Les preuves de paiement sont privées et accessibles au participant concerné et aux personnes autorisées à les examiner.
          </p>
        </section>

        <section>
          <h2 className="mb-3 font-display text-[1.375rem] text-[var(--ink-950)]">Vos droits</h2>
          <p className="text-[var(--ink-700)] leading-relaxed">
            Vous pouvez consulter et modifier les informations proposées sur votre profil. Vous pouvez supprimer votre compte depuis votre <Link href="/profile" className="font-semibold text-[var(--brand-dark)] hover:underline">profil</Link> : votre profil, vos inscriptions, vos messages, vos photos et vos justificatifs de paiement sont alors effacés définitivement. Les étapes sont détaillées sur la page <Link href="/supprimer-mon-compte" className="font-semibold text-[var(--brand-dark)] hover:underline">supprimer mon compte</Link>. Pour les options de contact concernant vos données, consultez la <Link href="/contact" className="font-semibold text-[var(--brand-dark)] hover:underline">page d’aide et de contact</Link>.
          </p>
        </section>
      </div>
    </div>
  )
}
