'use client'

import { useEffect } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { reportClientError } from '@/lib/client-monitoring'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
    reportClientError('render_error')
  }, [error])

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--line)] bg-white">
        <AlertTriangle className="h-6 w-6 text-[var(--ink-700)]" strokeWidth={1.5} aria-hidden="true" />
      </div>
      <h2 className="mb-2 font-display text-[1.75rem] leading-tight text-[var(--ink-950)]">Une erreur est survenue</h2>
      <p className="mb-6 max-w-xs text-sm text-[var(--ink-700)]">
        La page n’a pas pu être chargée. Réessayez ou revenez à l’accueil.
      </p>
      <div className="flex gap-3">
        <Button onClick={reset}>Réessayer</Button>
        <Button variant="outline" onClick={() => { window.location.href = '/' }}>Accueil</Button>
      </div>
    </div>
  )
}
