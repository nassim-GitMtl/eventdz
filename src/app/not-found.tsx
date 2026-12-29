import Link from 'next/link'
import { Compass } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="page-shell flex min-h-[60dvh] flex-col items-center justify-center py-16 text-center">
      <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-[var(--radius-xl)] bg-[var(--bg-muted)] text-[var(--ink-700)]">
        <Compass className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="text-sm font-semibold text-[var(--brand)]">Erreur 404</p>
      <h1 className="mt-1 font-display text-[1.75rem] leading-tight text-[var(--ink-950)]">Page introuvable</h1>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-[var(--ink-700)]">
        Cette page n&apos;existe pas, a été déplacée, ou l&apos;événement n&apos;est plus publié.
      </p>
      <div className="mt-6 flex gap-3">
        <Link href="/explore" className="inline-flex items-center rounded-[var(--radius-md)] bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-dark)]">
          Explorer les événements
        </Link>
        <Link href="/" className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--line-strong)] px-4 py-2 text-sm font-semibold text-[var(--ink-800)]">
          Accueil
        </Link>
      </div>
    </div>
  )
}
