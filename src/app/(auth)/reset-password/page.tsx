'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Mail } from 'lucide-react'
import { createSupabaseClient } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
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
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <span className="text-4xl">🔐</span>
          <h1 className="text-xl font-bold text-gray-900 mt-3">Mot de passe oublié ?</h1>
          <p className="text-gray-500 text-sm mt-1">
            Entrez votre email, on vous envoie un lien de réinitialisation.
          </p>
        </div>

        {sent ? (
          <div className="bg-green-50 border border-green-200 rounded-2xl p-6 text-center">
            <span className="text-3xl">📨</span>
            <h2 className="font-semibold text-green-800 mt-3 mb-2">Demande envoyée</h2>
            <p className="text-green-700 text-sm">Si cette adresse correspond à un compte, vous recevrez un lien. Vérifiez aussi les courriers indésirables.</p>
            <Link href="/login" className="mt-4 inline-block text-orange-500 text-sm font-medium hover:underline">
              Retour à la connexion
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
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

        <p className="text-center text-sm text-gray-500 mt-4">
          <Link href="/login" className="text-orange-500 font-medium hover:text-orange-600">
            ← Retour à la connexion
          </Link>
        </p>
      </div>
    </div>
  )
}
