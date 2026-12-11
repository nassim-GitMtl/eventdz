'use client'

import { useEffect } from 'react'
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
      <span className="text-6xl mb-4">⚠️</span>
      <h2 className="text-xl font-bold text-gray-900 mb-2">Une erreur est survenue</h2>
      <p className="text-gray-500 text-sm max-w-xs mb-6">
        La page n’a pas pu être chargée. Réessayez ou revenez à l’accueil.
      </p>
      <div className="flex gap-3">
        <Button onClick={reset}>Réessayer</Button>
        <Button variant="outline" onClick={() => window.location.href = '/'}>Accueil</Button>
      </div>
    </div>
  )
}
