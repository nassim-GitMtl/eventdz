import { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Supprimer mon compte — Event DZ',
  description: 'Comment supprimer votre compte Event DZ et les données effacées.',
}

// Public page linked from Google Play's data safety section: it must work without the app.
export default function DeleteAccountPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="section-title-lg">Supprimer mon compte Event DZ</h1>
      <p className="mt-3 text-sm leading-relaxed text-[var(--ink-700)]">
        Vous pouvez supprimer votre compte vous-même, depuis l’application Event DZ ou depuis ce site, sans réinstaller l’application.
      </p>

      <div className="mt-8 space-y-4">
        <section className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-6">
          <h2 className="font-semibold text-[var(--ink-950)]">Étapes</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[var(--ink-700)]">
            <li>Connectez-vous à Event DZ, dans l’application ou sur ce site.</li>
            <li>Ouvrez votre <Link href="/profile" className="font-semibold text-[var(--brand-dark)] underline">profil</Link>.</li>
            <li>Touchez « Supprimer mon compte », tapez SUPPRIMER puis confirmez avec « Supprimer ».</li>
          </ol>
          <p className="mt-3 text-sm leading-relaxed text-[var(--ink-700)]">La suppression est immédiate et définitive.</p>
        </section>

        <section className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-6">
          <h2 className="font-semibold text-[var(--ink-950)]">Ce qui est effacé</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--ink-700)]">
            <li>Votre profil, vos inscriptions, vos messages, vos photos et vos justificatifs de paiement.</li>
            <li>Vos participations à venir sont annulées, sans remboursement automatique. Contactez d’abord les organisateurs concernés.</li>
            <li>Si vous êtes organisateur : vos sorties sont supprimées, celles à venir sont annulées et leurs participants prévenus. L’historique des paiements et votre abonnement sont perdus : remboursez d’abord les participants.</li>
          </ul>
        </section>

        <section className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-6">
          <h2 className="font-semibold text-[var(--ink-950)]">Vous ne pouvez plus vous connecter ?</h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-700)]">
            Écrivez-nous depuis la page <Link href="/contact" className="font-semibold text-[var(--brand-dark)] underline">aide et contact</Link>, avec l’email de votre compte.
          </p>
        </section>
      </div>
    </div>
  )
}
