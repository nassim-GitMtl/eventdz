'use client'

import { useState, useEffect } from 'react'
import { X, Download } from 'lucide-react'
import { Button } from '@/components/ui/Button'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISSED_KEY = 'eventdz-install-dismissed'
const DISMISS_DAYS = 30

function recentlyDismissed() {
  try {
    const at = Number(localStorage.getItem(DISMISSED_KEY))
    return Number.isFinite(at) && Date.now() - at < DISMISS_DAYS * 86_400_000
  } catch { return false }
}

export function PWAInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      if (!recentlyDismissed()) setDeferredPrompt(e as BeforeInstallPromptEvent)
    }
    const onInstalled = () => setDeferredPrompt(null)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  if (!deferredPrompt) return null

  const dismiss = () => {
    try { localStorage.setItem(DISMISSED_KEY, String(Date.now())) } catch { /* Storage may be unavailable. */ }
    setDeferredPrompt(null)
  }

  const install = async () => {
    await deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') setDeferredPrompt(null)
    else dismiss()
  }

  return (
    <section className="page-shell py-8" aria-labelledby="install-title">
      <div className="flex flex-col gap-4 rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-5 sm:flex-row sm:items-center">
        <div className="flex-1">
          <h2 id="install-title" className="font-display text-[1.25rem] text-[var(--ink-950)]">Installer l&apos;app EventDZ</h2>
          <p className="mt-1 text-sm text-[var(--ink-700)]">
            Ouvrez EventDZ depuis votre écran d&apos;accueil, en plein écran. Une connexion reste nécessaire pour consulter les événements.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={install}><Download className="h-4 w-4" aria-hidden="true" /> Installer</Button>
          <button type="button" onClick={dismiss} aria-label="Masquer la proposition d'installation"
            className="rounded-full p-2 text-[var(--ink-500)] hover:bg-[var(--bg-muted)]">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  )
}
