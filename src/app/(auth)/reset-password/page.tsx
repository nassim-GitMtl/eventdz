'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Mail, KeyRound, MailCheck } from 'lucide-react'
import { createSupabaseClient } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { AuthShell } from '@/components/layout/AuthShell'
import toast from 'react-hot-toast'

export default function ResetPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) return toast.error('Email requis')

    setLoading(true)
    const supabase = createSupabaseClient()
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/recovery`,
      })
      if (error) throw error
      setSent(true)
    } catch {
      toast.error('Une erreur est survenue. Vérifiez votre email.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell>
        <div className="mb-8">
          <KeyRound className="h-8 w-8 text-[var(--ink-500)]" strokeWidth={1.5} aria-hidden="true" />
          <h1 className="mt-3 font-display text-[2.25rem] leading-[1] text-[var(--ink-950)]">Mot de passe oublié ?</h1>
          <p className="mt-1 text-sm text-[var(--ink-700)]">
            Entrez votre email, on vous envoie un lien de réinitialisation.
          </p>
        </div>

        {sent ? (
          <div className="rounded-[var(--radius-2xl)] bg-white p-6 text-center shadow-[var(--shadow-soft)]">
            <MailCheck className="mx-auto h-7 w-7 text-[var(--ink-500)]" strokeWidth={1.5} aria-hidden="true" />
            <h2 className="mt-3 mb-2 font-semibold text-[var(--ink-950)]">Demande envoyée</h2>
            <p className="text-sm text-[var(--ink-700)]">Si cette adresse correspond à un compte, vous recevrez un lien. Vérifiez aussi les courriers indésirables.</p>
            <Link href="/login" className="mt-4 inline-block text-sm font-semibold text-[var(--brand-dark)] hover:underline">
              Retour à la connexion
            </Link>
          </div>
        ) : (
          <div className="rounded-[var(--radius-2xl)] bg-white p-6 shadow-[var(--shadow-soft)]">
            <form onSubmit={handleReset} className="space-y-4">
              <Input
                label="Email"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="vous@example.com"
                leftIcon={<Mail className="w-4 h-4" />}
                required
              />
              <Button type="submit" fullWidth loading={loading} size="lg">
                Envoyer le lien
              </Button>
            </form>
          </div>
        )}

        <p className="mt-5 text-sm text-[var(--ink-700)]">
          <Link href="/login" className="font-semibold text-[var(--brand-dark)] hover:text-[var(--brand)]">
            ← Retour à la connexion
          </Link>
        </p>
    </AuthShell>
  )
}
