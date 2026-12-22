import type { Metadata } from 'next'
import Link from 'next/link'
import { WifiOff } from 'lucide-react'
import { RetryButton } from './RetryButton'

export const metadata: Metadata = { title: 'Hors ligne — Event DZ', robots: { index: false } }

// Precached by the service worker and shown when a page cannot be reached.
export default function OfflinePage() {
  return (
    <div className="page-shell flex min-h-[70dvh] flex-col items-center justify-center py-16 text-center">
      <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-[var(--radius-xl)] bg-[var(--bg-muted)] text-[var(--ink-700)]">
        <WifiOff className="h-6 w-6" aria-hidden="true" />
      </span>
      <h1 className="font-display text-[1.75rem] leading-tight text-[var(--ink-950)]">Vous êtes hors ligne</h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-[var(--ink-700)]">
        Cette page a besoin d&apos;une connexion. Vérifiez votre réseau puis réessayez.
      </p>
      <div className="mt-6 flex gap-3">
        <RetryButton />
        <Link href="/" className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--line-strong)] px-4 py-2 text-sm font-semibold text-[var(--ink-800)]">
          Accueil
        </Link>
      </div>
    </div>
  )
}
