'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Mail, Lock, User, Phone, Compass, ArrowRight } from 'lucide-react'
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
          data: { full_name: formData.fullName, phone: formData.phone || null },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      })
      if (error) {
        if (error.message.includes('already registered')) toast.error('Cet email est déjà utilisé')
        else toast.error(error.message)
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
    <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-[22rem] animate-fade-up">

        {/* Brand mark */}
        <div className="mb-7 text-center">
          <Link href="/" className="inline-flex items-center gap-2.5 mb-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[var(--brand-dark)] bg-[image:var(--brand-gradient)] text-white shadow-[var(--shadow-brand)]">
              <Compass className="h-5 w-5" strokeWidth={1.5} />
            </div>
            <span className="font-display text-[1.75rem] tracking-tight text-[var(--ink-950)]">
              Event<span className="text-gradient">DZ</span>
            </span>
          </Link>
          <h1 className="font-display text-[1.85rem] leading-[1.05] tracking-[-0.03em] text-[var(--ink-950)]">
            Créez votre compte
          </h1>
          <p className="mt-2 text-[0.875rem] text-[var(--ink-700)]">Rejoignez la communauté EventDZ</p>
        </div>

        {/* Form card */}
        <div className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white/95 p-6 shadow-[var(--shadow-card)]">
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
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="transition-colors hover:text-[var(--ink-950)]"
                  aria-label={showPassword ? 'Masquer' : 'Afficher'}
                >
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

            <p className="text-[0.75rem] leading-[1.65] text-[var(--ink-700)]">
              En vous inscrivant, vous acceptez nos{' '}
              <Link href="/terms" className="font-semibold text-[var(--brand-dark)] hover:underline">
                Conditions d&apos;utilisation
              </Link>
              {' '}et notre{' '}
              <Link href="/privacy" className="font-semibold text-[var(--brand-dark)] hover:underline">
                Politique de confidentialité
              </Link>.
            </p>

            <Button type="submit" fullWidth loading={loading} size="lg">
              {t('register')} <ArrowRight className="w-4 h-4" strokeWidth={2.2} />
            </Button>
          </form>
        </div>

        <p className="mt-5 text-center text-[0.875rem] text-[var(--ink-700)]">
          {t('hasAccount')}{' '}
          <Link
            href="/login"
            className="font-semibold text-[var(--brand-dark)] transition-colors hover:text-[var(--brand)]"
          >
            {t('login')}
          </Link>
        </p>
      </div>
    </div>
  )
}
