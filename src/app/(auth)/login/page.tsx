'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Mail, Lock, ArrowRight, Compass } from 'lucide-react'
import { createSupabaseClient } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useLocale } from '@/hooks/useLocale'
import toast from 'react-hot-toast'
import { safeRedirectPath } from '@/lib/redirect'

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  )
}

export default function LoginPage() {
  const { t } = useLocale()
  const router = useRouter()
  const supabase = createSupabaseClient()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})

  const validate = () => {
    const newErrors: typeof errors = {}
    if (!email) newErrors.email = 'Email requis'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) newErrors.email = 'Email invalide'
    if (!password) newErrors.password = 'Mot de passe requis'
    else if (password.length < 6) newErrors.password = 'Au moins 6 caractères'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setLoading(true)
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        if (error.message.includes('Invalid login')) toast.error('Email ou mot de passe incorrect')
        else if (error.message.includes('Email not confirmed')) toast.error('Veuillez confirmer votre email')
        else toast.error(error.message)
        return
      }
      toast.success('Connexion réussie !')
      router.push(safeRedirectPath(new URLSearchParams(window.location.search).get('redirectTo')))
      router.refresh()
    } catch {
      toast.error(t('somethingWentWrong'))
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleLogin = async () => {
    setLoading(true)
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeRedirectPath(new URLSearchParams(window.location.search).get('redirectTo')))}`,
        },
      })
      if (error) toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-[22rem] animate-fade-up">

        {/* Brand mark */}
        <div className="mb-8 text-center">
          <Link href="/" className="inline-flex items-center gap-2.5 mb-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[var(--brand-dark)] bg-[image:var(--brand-gradient)] text-white shadow-[var(--shadow-brand)]">
              <Compass className="h-5 w-5" strokeWidth={1.5} />
            </div>
            <span className="font-display text-[1.75rem] tracking-tight text-[var(--ink-950)]">
              Event<span className="text-gradient">DZ</span>
            </span>
          </Link>
          <h1 className="font-display text-[1.85rem] leading-[1.05] tracking-[-0.03em] text-[var(--ink-950)]">
            Content de vous revoir
          </h1>
          <p className="mt-2 text-[0.875rem] text-[var(--ink-700)]">Connectez-vous à votre compte</p>
        </div>

        {/* Form card */}
        <div className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white/95 p-6 shadow-[var(--shadow-card)]">
          <form onSubmit={handleLogin} className="space-y-4" noValidate>
            <Input
              label={t('email')}
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              error={errors.email}
              placeholder="vous@example.com"
              leftIcon={<Mail className="w-4 h-4" />}
              autoComplete="email"
              required
            />
            <div>
              <Input
                label={t('password')}
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                error={errors.password}
                placeholder="••••••••"
                leftIcon={<Lock className="w-4 h-4" />}
                rightIcon={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="transition-colors hover:text-[var(--ink-950)]"
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
                autoComplete="current-password"
                required
              />
              <div className="mt-2 text-right">
                <Link
                  href="/reset-password"
                  className="text-[0.75rem] font-semibold text-[var(--brand-dark)] transition-colors hover:text-[var(--brand)]"
                >
                  {t('forgotPassword')}
                </Link>
              </div>
            </div>

            <Button type="submit" fullWidth loading={loading} size="lg" className="mt-1">
              {t('login')} <ArrowRight className="w-4 h-4" strokeWidth={2.2} />
            </Button>
          </form>

          {process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === 'true' && <>
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[var(--line)]" />
            <span className="text-[0.75rem] font-medium text-[var(--ink-500)]">ou continuer avec</span>
            <div className="h-px flex-1 bg-[var(--line)]" />
          </div>

          <Button
            type="button"
            variant="outline"
            fullWidth
            onClick={handleGoogleLogin}
            disabled={loading}
          >
            <GoogleIcon />
            {t('signInWithGoogle')}
          </Button>
          </>}
        </div>

        <p className="mt-5 text-center text-[0.875rem] text-[var(--ink-700)]">
          {t('noAccount')}{' '}
          <Link
            href="/register"
            className="font-semibold text-[var(--brand-dark)] transition-colors hover:text-[var(--brand)]"
          >
            {t('register')}
          </Link>
        </p>
      </div>
    </div>
  )
}
