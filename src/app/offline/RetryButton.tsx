'use client'

import { useEffect } from 'react'
import { RefreshCw } from 'lucide-react'

export function RetryButton() {
  // Reload automatically once the connection comes back.
  useEffect(() => {
    const reload = () => window.location.reload()
    window.addEventListener('online', reload)
    return () => window.removeEventListener('online', reload)
  }, [])
  return (
    <button type="button" onClick={() => window.location.reload()}
      className="inline-flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-ink)] hover:bg-[var(--brand-dark)]">
      <RefreshCw className="h-4 w-4" aria-hidden="true" /> Réessayer
    </button>
  )
}
