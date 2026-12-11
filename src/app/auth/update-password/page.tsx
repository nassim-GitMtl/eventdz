'use client'

import { useState } from 'react'
import Link from 'next/link'
import { LockKeyhole } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { createSupabaseClient } from '@/lib/supabase'
import { errorMessage } from '@/lib/error-message'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import toast from 'react-hot-toast'

export default function UpdatePasswordPage() {
  const { user, loading } = useAuth()
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [saving, setSaving] = useState(false)
  const [complete, setComplete] = useState(false)

  async function updatePassword(event: React.FormEvent) {
    event.preventDefault()
    if (saving || !user) return
    if (password.length < 8) return toast.error('Utilisez au moins 8 caractères.')
    if (password !== confirmation) return toast.error('Les mots de passe ne correspondent pas.')
    setSaving(true)
    try {
      const { error } = await createSupabaseClient().auth.updateUser({ password })
      if (error) throw error
      setPassword('')
      setConfirmation('')
      setComplete(true)
    } catch (error) {
      toast.error(errorMessage(error, 'Impossible de modifier le mot de passe. Demandez un nouveau lien.'))
    } finally { setSaving(false) }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <section className="w-full max-w-sm bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
        <LockKeyhole className="w-8 h-8 text-orange-600 mb-4" aria-hidden="true" />
        <h1 className="text-xl font-bold mb-4">Nouveau mot de passe</h1>
        {loading ? <p role="status">Vérification du lien…</p> : complete ? (
          <div role="status"><p className="mb-4">Votre mot de passe a été mis à jour.</p><Link href="/profile" className="text-orange-700 underline">Continuer vers mon profil</Link></div>
        ) : !user ? (
          <div><p className="mb-4">Ce lien est expiré ou n’est plus valide. Ouvrez le lien dans le navigateur utilisé pour votre demande.</p><Link href="/reset-password" className="text-orange-700 underline">Demander un nouveau lien</Link></div>
        ) : (
          <form onSubmit={updatePassword} className="space-y-4">
            <Input label="Nouveau mot de passe" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} />
            <Input label="Confirmer le mot de passe" type="password" autoComplete="new-password" minLength={8} required value={confirmation} onChange={e => setConfirmation(e.target.value)} />
            <p className="text-sm text-gray-500">Au moins 8 caractères. Utilisez un mot de passe unique.</p>
            <Button type="submit" fullWidth loading={saving}>Enregistrer le mot de passe</Button>
          </form>
        )}
      </section>
    </div>
  )
}
