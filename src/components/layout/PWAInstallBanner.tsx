'use client'

import { useState, useEffect } from 'react'
import { X, Download } from 'lucide-react'
import { Button } from '@/components/ui/Button'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function PWAInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [showBanner, setShowBanner] = useState(false)

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
      setShowBanner(true)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  if (!showBanner) return null

  const handleInstall = async () => {
    if (!deferredPrompt) return
    await deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') setShowBanner(false)
  }

  return (
    <section className="px-4 py-10 bg-gradient-to-r from-orange-500 to-amber-500 text-white">
      <div className="max-w-xl mx-auto text-center">
        <span className="text-5xl mb-4 block">📱</span>
        <h2 className="text-xl font-bold mb-2">Installer l&apos;app EventDZ</h2>
        <p className="text-white/80 text-sm mb-6">
          Ajoutez EventDZ à votre écran d&apos;accueil pour y accéder plus facilement. Une connexion reste nécessaire pour utiliser le service.
        </p>
        <div className="flex gap-3 justify-center">
          <Button
            onClick={handleInstall}
            className="bg-white text-orange-600 hover:bg-orange-50"
          >
            <Download className="w-4 h-4" />
            Installer gratuitement
          </Button>
          <button
            onClick={() => setShowBanner(false)}
            className="p-2 rounded-xl hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
    </section>
  )
}
