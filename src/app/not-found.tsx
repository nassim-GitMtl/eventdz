import Link from 'next/link'
import { Button } from '@/components/ui/Button'

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
      <span className="text-7xl mb-4">🔍</span>
      <h1 className="text-4xl font-bold text-gray-900 mb-2">404</h1>
      <h2 className="text-xl font-semibold text-gray-700 mb-3">Page introuvable</h2>
      <p className="text-gray-500 max-w-xs mb-8">
        Cette page n&apos;existe pas ou a été déplacée.
      </p>
      <div className="flex gap-3">
        <Link href="/">
          <Button>🏠 Accueil</Button>
        </Link>
        <Link href="/explore">
          <Button variant="outline">🔍 Explorer</Button>
        </Link>
      </div>
    </div>
  )
}
