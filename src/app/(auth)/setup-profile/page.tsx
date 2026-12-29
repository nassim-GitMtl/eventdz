'use client'

import { CategoryIcon } from '@/components/events/CategoryIcon'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createSupabaseClient } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { WILAYAS } from '@/data/wilayas'
import { CATEGORIES } from '@/data/categories'
import { validateAlgerianPhone } from '@/lib/utils'
import { errorMessage } from '@/lib/error-message'
import toast from 'react-hot-toast'

const LANGUAGES = ['Français', 'Arabe', 'Tamazight', 'Anglais']

export default function SetupProfilePage() {
  const { user, refreshProfile, loading: authLoading } = useAuth()
  const router = useRouter()
  const supabase = createSupabaseClient()

  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    username: '',
    phone: '',
    wilaya_id: '',
    bio: '',
    languages: [] as string[],
    interests: [] as number[],
    role_intent: 'user',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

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
    if (!formData.username.trim()) e.username = 'Nom d\'utilisateur requis'
    else if (formData.username.length < 3) e.username = 'Au moins 3 caractères'
    else if (!/^[a-z0-9_]+$/.test(formData.username)) e.username = 'Lettres minuscules, chiffres et _ seulement'
    if (formData.phone && !validateAlgerianPhone(formData.phone)) e.phone = 'Numéro invalide'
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
          username: formData.username,
          phone: formData.phone || null,
          wilaya_id: formData.wilaya_id ? Number(formData.wilaya_id) : null,
          bio: formData.bio || null,
          languages: formData.languages,
          interests: CATEGORIES.filter(c => formData.interests.includes(c.id)).map(c => c.slug),
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', user.id)

      if (error) throw error

      await refreshProfile()
      toast.success('Profil complété. Bienvenue sur EventDZ')
      router.push(formData.role_intent === 'organizer' ? '/organizer-access' : '/')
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
    <div className="min-h-screen flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-lg">
        {/* Progress */}
        <div className="text-center mb-8">
          <h1 className="mb-1 font-display text-[2rem] leading-tight text-[var(--ink-950)]">Complétez votre profil</h1>
          <p className="text-sm text-[var(--ink-700)]">Votre wilaya sert à vous proposer les sorties proches de chez vous.</p>
          <div className="flex justify-center gap-2 mt-4">
            {[0, 1, 2].map(i => (
              <div key={i} className={`h-1.5 w-12 rounded-full transition-colors ${i <= step ? 'bg-[var(--brand)]' : 'bg-[var(--line)]'}`} />
            ))}
          </div>
        </div>

        <div className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-6">
          {step === 0 && (
            <div className="space-y-4">
              <h2 className="font-semibold text-[var(--ink-950)] mb-4">Informations de base</h2>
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
                          ? 'border-orange-400 bg-orange-50 text-orange-700 font-medium'
                          : 'border-gray-200 text-gray-600'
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
      </div>
    </div>
  )
}
