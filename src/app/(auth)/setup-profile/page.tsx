'use client'

import { CategoryIcon } from '@/components/events/CategoryIcon'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createSupabaseClient } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { AuthShell } from '@/components/layout/AuthShell'
import { WILAYAS } from '@/data/wilayas'
import { CATEGORIES } from '@/data/categories'
import { normalizePhone, normalizeSocialLink, PROFILE_NAME_FALLBACK } from '@/lib/profile-contact'
import { safeRedirectPath } from '@/lib/redirect'
import { errorMessage } from '@/lib/error-message'
import toast from 'react-hot-toast'

const LANGUAGES = ['Français', 'Arabe', 'Tamazight', 'Anglais']

export default function SetupProfilePage() {
  const { user, profile, refreshProfile, loading: authLoading } = useAuth()
  const router = useRouter()
  const supabase = createSupabaseClient()

  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    full_name: '',
    username: '',
    phone: '',
    instagram: '',
    facebook: '',
    wilaya_id: '',
    bio: '',
    languages: [] as string[],
    interests: [] as number[],
    role_intent: 'user',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Existing accounts sent here by the profile gate keep what they already filled in.
  const [prefilledFor, setPrefilledFor] = useState<string | null>(null)
  if (profile && prefilledFor !== profile.id) {
    setPrefilledFor(profile.id)
    setFormData(prev => ({
      ...prev,
      full_name: prev.full_name || (profile.full_name && profile.full_name !== PROFILE_NAME_FALLBACK ? profile.full_name : ''),
      username: prev.username || profile.username || '',
      phone: prev.phone || profile.phone || '',
      instagram: prev.instagram || profile.instagram || '',
      facebook: prev.facebook || profile.facebook || '',
      wilaya_id: prev.wilaya_id || (profile.wilaya_id ? String(profile.wilaya_id) : ''),
      bio: prev.bio || profile.bio || '',
      languages: prev.languages.length ? prev.languages : profile.languages ?? [],
      interests: prev.interests.length ? prev.interests : CATEGORIES.filter(c => (profile.interests ?? []).includes(c.slug)).map(c => c.id),
    }))
  }

  useEffect(() => {
    if (!authLoading && !user) router.push('/login')
  }, [user, authLoading, router])

  const update = (key: string, value: unknown) => {
    setFormData(prev => ({ ...prev, [key]: value }))
    setErrors(prev => { const e = { ...prev }; delete e[key]; return e })
  }

  const toggleInterest = (id: number) => {
    setFormData(prev => ({
      ...prev,
      interests: prev.interests.includes(id)
        ? prev.interests.filter(i => i !== id)
        : [...prev.interests, id],
    }))
  }

  const toggleLanguage = (lang: string) => {
    setFormData(prev => ({
      ...prev,
      languages: prev.languages.includes(lang)
        ? prev.languages.filter(l => l !== lang)
        : [...prev.languages, lang],
    }))
  }

  const validate = () => {
    const e: Record<string, string> = {}
    if (!formData.full_name.trim() || formData.full_name.trim() === PROFILE_NAME_FALLBACK) e.full_name = 'Votre nom est requis'
    if (!formData.username.trim()) e.username = 'Nom d\'utilisateur requis'
    else if (formData.username.length < 3) e.username = 'Au moins 3 caractères'
    else if (!/^[a-z0-9_]+$/.test(formData.username)) e.username = 'Lettres minuscules, chiffres et _ seulement'
    if (!normalizePhone(formData.phone)) e.phone = 'Numéro algérien requis (ex : 0551234567)'
    if (normalizeSocialLink('instagram', formData.instagram) === null) e.instagram = 'Lien Instagram invalide'
    if (normalizeSocialLink('facebook', formData.facebook) === null) e.facebook = 'Lien Facebook invalide'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSave = async () => {
    if (!validate() || !user) return
    setLoading(true)
    try {
      const { data: existing, error: lookupError } = await supabase
        .from('public_profiles')
        .select('id')
        .eq('username', formData.username)
        .neq('user_id', user.id)
        .maybeSingle()
      if (lookupError) throw lookupError

      if (existing) {
        setErrors({ username: 'Ce nom d\'utilisateur est déjà pris' })
        setLoading(false)
        return
      }

      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: formData.full_name.trim(),
          username: formData.username,
          phone: normalizePhone(formData.phone),
          instagram: normalizeSocialLink('instagram', formData.instagram) || null,
          facebook: normalizeSocialLink('facebook', formData.facebook) || null,
          wilaya_id: formData.wilaya_id ? Number(formData.wilaya_id) : null,
          bio: formData.bio || null,
          languages: formData.languages,
          interests: CATEGORIES.filter(c => formData.interests.includes(c.id)).map(c => c.slug),
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', user.id)
        .select('id')
        .single()

      if (error) throw error

      await refreshProfile()
      toast.success('Profil complété. Bienvenue sur EventDZ')
      const next = new URLSearchParams(window.location.search).get('next')
      router.push(formData.role_intent === 'organizer' ? '/organizer-access' : safeRedirectPath(next, '/'))
    } catch (err) {
      // public_profiles hides banned accounts, so the UNIQUE constraint can still
      // reject a name the lookup above did not see.
      if (err && typeof err === 'object' && 'code' in err && err.code === '23505') {
        setErrors({ username: 'Ce nom d\'utilisateur est déjà pris' })
      } else {
        toast.error(errorMessage(err))
      }
    } finally {
      setLoading(false)
    }
  }

  if (!user) return null

  return (
    <AuthShell wide>
        {/* Progress */}
        <div className="mb-8">
          <h1 className="mb-2 font-display text-[2.25rem] leading-[1] text-[var(--ink-950)]">Complétez votre profil</h1>
          <p className="text-sm text-[var(--ink-700)]">Votre wilaya sert à vous proposer les sorties proches de chez vous.</p>
          <div className="mt-4 flex gap-2">
            {[0, 1, 2].map(i => (
              <div key={i} className={`h-1.5 w-12 rounded-full transition-colors ${i <= step ? 'bg-[var(--brand)]' : 'bg-[var(--line)]'}`} />
            ))}
          </div>
        </div>

        <div className="rounded-[var(--radius-2xl)] bg-white p-6 shadow-[var(--shadow-soft)]">
          {step === 0 && (
            <div className="space-y-4">
              <h2 className="font-semibold text-[var(--ink-950)] mb-4">Informations de base</h2>
              <Input
                label="Nom complet"
                value={formData.full_name}
                onChange={e => update('full_name', e.target.value)}
                error={errors.full_name}
                placeholder="ex : Karim Benali"
                autoComplete="name"
                required
              />
              <Input
                label="Nom d'utilisateur"
                value={formData.username}
                onChange={e => update('username', e.target.value.toLowerCase())}
                error={errors.username}
                placeholder="ex: karim_alger"
                hint="Uniquement lettres minuscules, chiffres et _"
                required
              />
              <Input
                label="Téléphone algérien"
                type="tel"
                value={formData.phone}
                onChange={e => update('phone', e.target.value)}
                error={errors.phone}
                placeholder="0551 234 567"
                hint="Les organisateurs de vos sorties pourront vous appeler."
                autoComplete="tel"
                required
              />
              <Input
                label="Instagram (facultatif)"
                value={formData.instagram}
                onChange={e => update('instagram', e.target.value)}
                error={errors.instagram}
                placeholder="@votre.nom"
                autoCapitalize="none"
              />
              <Input
                label="Facebook (facultatif)"
                value={formData.facebook}
                onChange={e => update('facebook', e.target.value)}
                error={errors.facebook}
                placeholder="facebook.com/votre.nom"
                hint="Visible seulement par les organisateurs de vos sorties"
                autoCapitalize="none"
              />
              <Select
                label="Votre wilaya"
                value={formData.wilaya_id}
                onChange={e => update('wilaya_id', e.target.value)}
                options={WILAYAS.map(w => ({ value: w.id, label: `${w.code} - ${w.name_fr}` }))}
                placeholder="Sélectionner votre wilaya"
              />
              <Textarea
                label="Bio (optionnel)"
                value={formData.bio}
                onChange={e => update('bio', e.target.value)}
                placeholder="Parlez-vous un peu..."
                rows={3}
              />
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <h2 className="font-semibold text-[var(--ink-950)] mb-4">Vos centres d&apos;intérêt</h2>
              <p className="text-sm text-[var(--ink-700)] mb-3">Sélectionnez ce qui vous intéresse pour recevoir des recommandations personnalisées.</p>
              <div className="grid grid-cols-3 gap-2">
                {CATEGORIES.map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => toggleInterest(cat.id)}
                    className={`flex flex-col items-center gap-1 p-3 rounded-xl border-2 text-center transition-colors ${
                      formData.interests.includes(cat.id)
                        ? 'border-[var(--brand)] bg-[var(--brand-light)]'
                        : 'border-[var(--line)] hover:border-[var(--line-strong)]'
                    }`}
                  >
                    <CategoryIcon slug={cat.slug} className="h-5 w-5 text-[var(--ink-700)]" />
                    <span className="text-xs font-medium text-[var(--ink-800)] leading-tight">{cat.name_fr}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <h2 className="font-semibold text-[var(--ink-950)] mb-4">Comment utiliserez-vous EventDZ ?</h2>

              <div className="space-y-3">
                {[
                  { value: 'user', label: 'Participer à des événements', desc: 'Je veux rejoindre des sorties et activités' },
                  { value: 'organizer', label: 'Demander un accès organisateur', desc: 'Notre équipe vous contactera avant de valider votre accès' },
                ].map(opt => (
                  <label
                    key={opt.value}
                    className={`flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-colors ${
                      formData.role_intent === opt.value ? 'border-[var(--brand)] bg-[var(--brand-light)]' : 'border-[var(--line)]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value={opt.value}
                      checked={formData.role_intent === opt.value}
                      onChange={() => update('role_intent', opt.value)}
                      className="accent-[var(--brand)]"
                    />
                    <div>
                      <p className="font-semibold text-[var(--ink-950)]">{opt.label}</p>
                      <p className="text-xs text-[var(--ink-700)]">{opt.desc}</p>
                    </div>
                  </label>
                ))}
              </div>

              <div>
                <label className="text-sm font-medium text-[var(--ink-800)] mb-2 block">Langues parlées</label>
                <div className="flex flex-wrap gap-2">
                  {LANGUAGES.map(lang => (
                    <button
                      key={lang}
                      onClick={() => toggleLanguage(lang)}
                      className={`px-3 py-1.5 rounded-full text-sm border-2 transition-colors ${
                        formData.languages.includes(lang)
                          ? 'border-[var(--brand)] bg-[var(--brand-light)] font-medium text-[var(--brand-dark)]'
                          : 'border-[var(--line)] text-[var(--ink-700)]'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Navigation */}
        <div className="flex gap-3 justify-between mt-4">
          {step > 0 ? (
            <Button variant="ghost" onClick={() => setStep(s => s - 1)}>← Retour</Button>
          ) : <div />}
          {step < 2 ? (
            <Button onClick={() => { if (step === 0 && !validate()) return; setStep(s => s + 1) }}>
              Suivant →
            </Button>
          ) : (
            <Button onClick={handleSave} loading={loading}>
              Commencer
            </Button>
          )}
        </div>
    </AuthShell>
  )
}
