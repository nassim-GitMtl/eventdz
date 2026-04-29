'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Mail, Lock, User, Phone } from 'lucide-react'
import { createSupabaseClient } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useLocale } from '@/hooks/useLocale'
import { validateAlgerianPhone } from '@/lib/utils'
import toast from 'react-hot-toast'

export default function RegisterPage() {
  const { t } = useLocale()
  const router = useRouter()
  const supabase = createSupabaseClient()

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const update = (key: string, value: string) => setFormData(prev => ({ ...prev, [key]: value }))

  const validate = () => {
    const newErrors: Record<string, string> = {}
    if (!formData.fullName.trim()) newErrors.fullName = 'Nom requis'
    if (!formData.email) newErrors.email = 'Email requis'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Email invalide'
    if (formData.phone && !validateAlgerianPhone(formData.phone)) {
      newErrors.phone = 'Numéro algérien invalide (ex: 0551234567)'
    }
    if (!formData.password) newErrors.password = 'Mot de passe requis'
    else if (formData.password.length < 6) newErrors.password = 'Au moins 6 caractères'
    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Les mots de passe ne correspondent pas'
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setLoading(true)
    try {
      const { data, error } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            full_name: formData.fullName,
            phone: formData.phone || null,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      })

      if (error) {
        if (error.message.includes('already registered')) {
          toast.error('Cet email est déjà utilisé')
        } else {
          toast.error(error.message)
        }
        return
      }

      if (data.user && !data.session) {
        toast.success('Vérifiez votre email pour confirmer votre compte.')
        router.push('/login')
      } else if (data.session) {
        toast.success('Compte créé avec succès !')
        router.push('/setup-profile')
      }
    } catch {
      toast.error(t('somethingWentWrong'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2">
            <span className="text-3xl">🎉</span>
            <span className="text-2xl font-bold text-gray-900">Event<span className="text-orange-500">DZ</span></span>
          </Link>
          <h1 className="text-xl font-bold text-gray-900 mt-4">Créez votre compte</h1>
          <p className="text-gray-500 text-sm mt-1">Rejoignez la communauté EventDZ 🇩🇿</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <form onSubmit={handleRegister} className="space-y-4" noValidate>
            <Input
              label={t('fullName')}
              type="text"
              value={formData.fullName}
              onChange={e => update('fullName', e.target.value)}
              error={errors.fullName}
              placeholder="Votre nom complet"
              leftIcon={<User className="w-4 h-4" />}
              autoComplete="name"
              required
            />
            <Input
              label={t('email')}
              type="email"
              value={formData.email}
              onChange={e => update('email', e.target.value)}
              error={errors.email}
              placeholder="vous@example.com"
              leftIcon={<Mail className="w-4 h-4" />}
              autoComplete="email"
              required
            />
            <Input
              label={`${t('phone')} (facultatif)`}
              type="tel"
              value={formData.phone}
              onChange={e => update('phone', e.target.value)}
              error={errors.phone}
              placeholder="0551 234 567"
              leftIcon={<Phone className="w-4 h-4" />}
              hint="Format algérien: 05/06/07 XXXXXXXX"
              autoComplete="tel"
            />
            <Input
              label={t('password')}
              type={showPassword ? 'text' : 'password'}
              value={formData.password}
              onChange={e => update('password', e.target.value)}
              error={errors.password}
              placeholder="Minimum 6 caractères"
              leftIcon={<Lock className="w-4 h-4" />}
              rightIcon={
                <button type="button" onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
              autoComplete="new-password"
              required
            />
            <Input
              label={t('confirmPassword')}
              type="password"
              value={formData.confirmPassword}
              onChange={e => update('confirmPassword', e.target.value)}
              error={errors.confirmPassword}
              placeholder="Répétez le mot de passe"
              leftIcon={<Lock className="w-4 h-4" />}
              autoComplete="new-password"
              required
            />

            <p className="text-xs text-gray-500">
              En vous inscrivant, vous acceptez nos{' '}
              <Link href="/terms" className="text-orange-500 hover:underline">Conditions d&apos;utilisation</Link>
              {' '}et notre{' '}
              <Link href="/privacy" className="text-orange-500 hover:underline">Politique de confidentialité</Link>.
            </p>

            <Button type="submit" fullWidth loading={loading} size="lg">
              {t('register')}
            </Button>
          </form>
        </div>

        <p className="text-center text-sm text-gray-500 mt-4">
          {t('hasAccount')}{' '}
          <Link href="/login" className="text-orange-500 font-medium hover:text-orange-600">
            {t('login')}
          </Link>
        </p>
      </div>
    </div>
  )
}
