import Link from 'next/link'
import { Mail, ShieldCheck, CalendarDays } from 'lucide-react'
import { serviceCopy, supportEmail } from '@/lib/service-copy'

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="section-title-lg">Aide et contact</h1>
      <p className="mt-3 text-sm leading-relaxed text-[var(--ink-700)]">{serviceCopy.support}</p>
      <div className="mt-8 space-y-4">
        <section className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-6">
          <Mail className="mb-3 h-6 w-6 text-[var(--brand-dark)]" aria-hidden="true" />
          <h2 className="font-semibold">Contacter l&apos;équipe</h2>
          {supportEmail ? <>
            <p className="mt-2 text-sm leading-relaxed">Écrivez-nous depuis votre messagerie. Le lien ci-dessous prépare un email ; il ne l&apos;envoie pas automatiquement.</p>
            <a href={`mailto:${supportEmail}`} className="mt-3 inline-block break-all font-semibold text-[var(--brand-dark)] underline">{supportEmail}</a>
          </> : <p className="mt-2 text-sm leading-relaxed text-[var(--ink-700)]">Le contact direct avec l&apos;équipe n&apos;est pas encore configuré. Aucun formulaire de cette page n&apos;envoie de message.</p>}
        </section>
        <section className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-6">
          <ShieldCheck className="mb-3 h-6 w-6 text-[var(--brand-dark)]" aria-hidden="true" />
          <h2 className="font-semibold">Demander un accès organisateur</h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-700)]">{serviceCopy.organizerAccess}</p>
          <Link href="/organizer-access" className="mt-3 inline-block font-semibold text-[var(--brand-dark)] underline">Envoyer une demande d&apos;accès</Link>
        </section>
        <section className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-6">
          <CalendarDays className="mb-3 h-6 w-6 text-[var(--brand-dark)]" aria-hidden="true" />
          <h2 className="font-semibold">Une question sur un événement ?</h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-700)]">Consultez sa fiche et les informations de son organisateur. Pour un contenu suspect, utilisez le bouton de signalement sur la fiche de l&apos;événement.</p>
          <Link href="/explore" className="mt-3 inline-block font-semibold text-[var(--brand-dark)] underline">Consulter les événements</Link>
        </section>
        <p className="text-sm leading-relaxed text-[var(--ink-700)]">En cas d&apos;urgence, contactez les services d&apos;urgence de votre région, pas la plateforme.</p>
      </div>
    </div>
  )
}
