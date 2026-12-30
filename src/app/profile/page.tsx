'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Camera, ChevronRight, Edit2, MapPin, Calendar, Globe, Star } from 'lucide-react'
import { createSupabaseClient } from '@/lib/supabase'
import { uploadFile } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { useLocale } from '@/hooks/useLocale'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Badge, VerifiedBadge } from '@/components/ui/Badge'
import { Input, Textarea, Select } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { AccountSafety } from '@/components/profile/AccountSafety'
import { EventCard } from '@/components/events/EventCard'
import { EventListSkeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { WILAYAS } from '@/data/wilayas'
import { formatDate } from '@/lib/utils'
import toast from 'react-hot-toast'
import type { Profile, Event, Review } from '@/types'
import { errorMessage } from '@/lib/error-message'
import { normalizePhone, normalizeSocialLink } from '@/lib/profile-contact'
import type { Locale } from '@/lib/i18n'

type Tab = 'joined' | 'created' | 'saved' | 'reviews'

export default function ProfilePage() {
  const { user, profile: authProfile, isOrganizer, refreshProfile, loading: authLoading } = useAuth()
  const { t, locale, setLocale } = useLocale()
  const router = useRouter()

  const [activeTab, setActiveTab] = useState<Tab>('joined')
  const [editMode, setEditMode] = useState(false)
  const [loading, setLoading] = useState(false)
  const [eventsLoading, setEventsLoading] = useState(false)
  // Captured once per visit: which outings are already over.
  const [loadedAt] = useState(() => Date.now())
  const [events, setEvents] = useState<Event[]>([])
  const [savedEvents, setSavedEvents] = useState<Event[]>([])
  const [joinedEvents, setJoinedEvents] = useState<Event[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [tabError, setTabError] = useState('')
  const [revision, setRevision] = useState(0)
  const [formData, setFormData] = useState<Partial<Profile>>({})
  const [supabase] = useState(() => createSupabaseClient())

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.push('/login')
      return
    }

    let isActive = true

    const loadTab = async () => {
      setEventsLoading(true)
      setTabError('')
      try {
        if (activeTab === 'joined') {
        const { data, error } = await supabase
          .from('event_participants')
          .select('event:events(*, category:event_categories(*), wilaya:wilayas(*), images:event_images(*))')
          .eq('user_id', user.id)
          .in('status', ['approved', 'confirmed', 'checked_in'])
          .order('created_at', { ascending: false })
          .limit(12)
        if (error) throw error
        if (isActive) {
          setJoinedEvents(data?.map(d => d.event as unknown as Event).filter(Boolean) ?? [])
        }
        } else if (activeTab === 'created') {
          const { data, error } = await supabase.from('events').select('*, category:event_categories(*), wilaya:wilayas(*), images:event_images(*)')
            .eq('organizer_id', user.id).order('created_at', { ascending: false }).limit(24)
          if (error) throw error
          if (isActive) setEvents((data ?? []) as unknown as Event[])
        } else if (activeTab === 'saved') {
          const { data, error } = await supabase.from('saved_events').select('event:events(*, category:event_categories(*), wilaya:wilayas(*), images:event_images(*))')
            .eq('user_id', user.id).order('created_at', { ascending: false }).limit(24)
          if (error) throw error
          if (isActive) setSavedEvents(data?.map(row => row.event as unknown as Event).filter(Boolean) ?? [])
        } else {
          const { data, error } = await supabase.from('reviews').select('*').eq('reviewee_id', user.id).order('created_at', { ascending: false }).limit(24)
          if (error) throw error
          if (isActive) setReviews((data ?? []) as Review[])
        }
      } catch (error) {
        if (isActive) setTabError(errorMessage(error, 'Impossible de charger cette rubrique.'))
      } finally {
        if (isActive) {
          setEventsLoading(false)
        }
      }
    }

    void loadTab()

    return () => {
      isActive = false
    }
  }, [authLoading, router, supabase, user, activeTab, revision])

  const handleTabChange = (tab: Tab) => {
    setActiveTab(tab)
  }

  const handleOpenEdit = () => {
    if (authProfile) {
      setFormData(authProfile)
    }
    setEditMode(true)
  }

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { toast.error('Choisissez une image JPG, PNG ou WebP.'); return }
    if (file.size > 5 * 1024 * 1024) { toast.error('Image trop grande (max 5MB)'); return }

    try {
      const path = `avatars/${user.id}/${Date.now()}`
      const url = await uploadFile('avatars', path, file)
      await supabase.from('profiles').update({ avatar_url: url }).eq('user_id', user.id).select('user_id').single().throwOnError()
      await refreshProfile()
      toast.success('Photo mise à jour !')
    } catch { toast.error(t('somethingWentWrong')) }
  }

  const handleSave = async () => {
    if (!user) return
    if (!formData.full_name?.trim()) { toast.error('Votre nom est requis'); return }
    const phone = normalizePhone(formData.phone)
    if (!phone) { toast.error('Numéro algérien requis (ex : 0551234567)'); return }
    const instagram = normalizeSocialLink('instagram', formData.instagram ?? '')
    if (instagram === null) { toast.error('Lien Instagram invalide'); return }
    const facebook = normalizeSocialLink('facebook', formData.facebook ?? '')
    if (facebook === null) { toast.error('Lien Facebook invalide'); return }
    setLoading(true)
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: formData.full_name.trim(),
          username: formData.username,
          phone,
          instagram: instagram || null,
          facebook: facebook || null,
          bio: formData.bio,
          wilaya_id: formData.wilaya_id,
          languages: formData.languages,
          interests: formData.interests,
          emergency_contact_name: formData.emergency_contact_name,
          emergency_contact_phone: formData.emergency_contact_phone,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', user.id)

      if (error) throw error
      await refreshProfile()
      setEditMode(false)
      toast.success('Profil mis à jour !')
    } catch { toast.error(t('somethingWentWrong')) }
    finally { setLoading(false) }
  }

  if (authLoading) return <div className="flex items-center justify-center min-h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--brand)]" /></div>
  if (!user) return null
  if (!authProfile) return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-4 text-[var(--ink-700)]">
      <p>Profil introuvable.</p>
      <button onClick={() => router.push('/')} className="font-semibold text-[var(--brand-dark)] underline">Retour à l&apos;accueil</button>
    </div>
  )

  const displayedEvents = activeTab === 'joined' ? joinedEvents
    : activeTab === 'created' ? events
    : activeTab === 'saved' ? savedEvents
    : []

  return (
    <div className="app-page pt-2">
      {/* Profile header */}
      <div className="mb-4 rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-5 sm:p-6">
        <div className="flex items-start gap-4">
          {/* Avatar */}
          <div className="relative flex-shrink-0">
            <Avatar src={authProfile.avatar_url} name={authProfile.full_name} size="xl" />
            <label className="absolute bottom-0 end-0 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[var(--brand)] text-[var(--brand-ink)] ring-2 ring-white hover:bg-[var(--brand-hover)]">
              <Camera className="h-3.5 w-3.5" />
              <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" aria-label="Changer la photo" />
            </label>
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="font-display text-[1.75rem] leading-tight text-[var(--ink-950)]">{authProfile.full_name}</h1>
                {authProfile.username && <p className="text-[var(--ink-700)] text-sm">@{authProfile.username}</p>}
                <div className="flex flex-wrap gap-1 mt-2">
                  {authProfile.is_verified && <VerifiedBadge />}
                  <Badge variant={authProfile.role === 'admin' ? 'danger' : authProfile.role === 'verified_organizer' ? 'success' : 'default'}>
                    {authProfile.role === 'admin' ? 'Admin' : authProfile.role === 'verified_organizer' ? 'Organisateur vérifié' : authProfile.role === 'organizer' ? 'Organisateur' : 'Membre'}
                  </Badge>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={handleOpenEdit}>
                <Edit2 className="w-3.5 h-3.5" /> Modifier
              </Button>
            </div>

            {authProfile.bio && (
              <p className="mt-3 text-sm leading-relaxed text-[var(--ink-700)]">{authProfile.bio}</p>
            )}

            <div className="mt-3 flex flex-wrap gap-4 text-sm text-[var(--ink-500)]">
              {authProfile.wilaya_id && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {WILAYAS.find(w => w.id === authProfile.wilaya_id)?.name_fr}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Membre depuis {formatDate(authProfile.created_at, locale, 'MMMM yyyy')}
              </span>
            </div>

            {authProfile.interests && authProfile.interests.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {authProfile.interests.map(interest => (
                  <Badge key={interest} variant="default">{interest}</Badge>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Language switcher */}
      <div className="mb-6 flex flex-col gap-3 rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-[var(--ink-800)]">
          <Globe className="w-4 h-4" />
          <span className="text-sm font-medium">Langue de l&apos;interface</span>
        </div>
        <div className="flex gap-2">
          {(['fr', 'ar', 'en'] as Locale[]).map(lang => (
            <button
              key={lang}
              onClick={() => setLocale(lang)}
              aria-pressed={locale === lang}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                locale === lang ? 'bg-[var(--forest)] text-[var(--forest-ink)]' : 'bg-[var(--bg-muted)] text-[var(--ink-800)] hover:bg-[var(--line-strong)]'
              }`}
            >
              {lang === 'fr' ? 'Français' : lang === 'ar' ? 'العربية' : 'English'}
            </button>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="no-scrollbar mb-6 flex gap-2 overflow-x-auto" aria-label="Rubriques du profil">
        {[
          { key: 'joined' as Tab, label: 'Rejoints' },
          { key: 'created' as Tab, label: 'Créés' },
          { key: 'saved' as Tab, label: 'Sauvegardés' },
          { key: 'reviews' as Tab, label: 'Avis' },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => handleTabChange(tab.key)}
            aria-pressed={activeTab === tab.key}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === tab.key ? 'bg-[var(--forest)] text-[var(--forest-ink)]' : 'bg-white text-[var(--ink-800)] ring-1 ring-inset ring-[var(--line)] hover:bg-[var(--bg-muted)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Events grid */}
      {tabError ? <div role="alert" className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-5"><p>{tabError}</p><Button className="mt-3" variant="outline" onClick={() => setRevision(value => value + 1)}>Réessayer</Button></div> : eventsLoading ? <EventListSkeleton count={6} /> : activeTab === 'reviews' ? (
        reviews.length ? <div className="divide-y divide-[var(--line)] rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white px-5">{reviews.map(review => <article key={review.id} className="py-5"><div className="flex items-center gap-2 text-sm font-semibold"><Star className="h-4 w-4 text-[var(--brand-dark)]" />{review.rating} / 5<time dateTime={review.created_at} className="ms-auto text-xs font-normal text-[var(--ink-700)]">{formatDate(review.created_at, locale)}</time></div>{review.comment && <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink-700)]">{review.comment}</p>}</article>)}</div> : <EmptyState icon="⭐" title="Aucun avis reçu" description="Les avis reçus après vos sorties apparaîtront ici." />
      ) :
      displayedEvents.length === 0 ? (
        <EmptyState
          icon={activeTab === 'joined' ? '🎉' : activeTab === 'created' ? '📅' : '❤️'}
          title={
            activeTab === 'joined' ? 'Aucun événement rejoint' :
            activeTab === 'created' ? 'Aucun événement créé' :
            'Aucun événement sauvegardé'
          }
          description={
            activeTab === 'joined' ? 'Explorez et rejoignez des événements !' :
            activeTab === 'created' ? (isOrganizer ? 'Retrouvez ici vos sorties, brouillons et demandes de publication.' : 'Demandez un accès organisateur pour proposer des sorties.') :
            'Sauvegardez les événements qui vous intéressent.'
          }
          action={
            activeTab === 'joined' ? { label: 'Explorer', onClick: () => router.push('/explore') } :
            activeTab === 'created' ? { label: isOrganizer ? 'Créer' : 'Demander un accès', onClick: () => router.push(isOrganizer ? '/events/create' : '/organizer-access') } :
            { label: 'Explorer', onClick: () => router.push('/explore') }
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {displayedEvents.map(event => (
            <div key={event.id}>{activeTab === 'created' && event.status !== 'published' && <p className="mb-2 text-xs font-semibold text-[var(--brand-dark)]">{event.status === 'pending_approval' ? 'En attente de modération' : event.status === 'draft' ? 'Brouillon' : event.status === 'cancelled' ? 'Annulé' : 'Archivé'}</p>}<EventCard event={event} ended={Date.parse(event.end_date) < loadedAt} /></div>
          ))}
        </div>
      )}

      {/* In the apps the website footer is hidden: its information pages live here instead. */}
      <nav aria-label="Informations" className="hidden mt-8 in-app:block">
        <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white">
          <li><Link href="/safety" className="flex items-center justify-between px-5 py-4 text-sm font-semibold text-[var(--ink-950)]">Sécurité<ChevronRight className="h-4 w-4 text-[var(--ink-500)] rtl:rotate-180" aria-hidden="true" /></Link></li>
          <li><Link href="/contact" className="flex items-center justify-between px-5 py-4 text-sm font-semibold text-[var(--ink-950)]">Contact<ChevronRight className="h-4 w-4 text-[var(--ink-500)] rtl:rotate-180" aria-hidden="true" /></Link></li>
          <li><Link href="/terms" className="flex items-center justify-between px-5 py-4 text-sm font-semibold text-[var(--ink-950)]">Conditions d&apos;utilisation<ChevronRight className="h-4 w-4 text-[var(--ink-500)] rtl:rotate-180" aria-hidden="true" /></Link></li>
          <li><Link href="/privacy" className="flex items-center justify-between px-5 py-4 text-sm font-semibold text-[var(--ink-950)]">Confidentialité<ChevronRight className="h-4 w-4 text-[var(--ink-500)] rtl:rotate-180" aria-hidden="true" /></Link></li>
        </ul>
      </nav>

      <AccountSafety userId={user.id} organizer={isOrganizer} />

      {/* Edit profile modal */}
      <Modal isOpen={editMode} onClose={() => setEditMode(false)} title="Modifier mon profil" size="lg">
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              label="Nom complet"
              value={formData.full_name ?? ''}
              onChange={e => setFormData(prev => ({ ...prev, full_name: e.target.value }))}
              required
            />
            <Input
              label="Nom d'utilisateur"
              value={formData.username ?? ''}
              onChange={e => setFormData(prev => ({ ...prev, username: e.target.value }))}
            />
          </div>
          <Input
            label="Téléphone"
            type="tel"
            value={formData.phone ?? ''}
            onChange={e => setFormData(prev => ({ ...prev, phone: e.target.value }))}
            placeholder="0551 234 567"
            hint="Les organisateurs de vos sorties pourront vous appeler."
            autoComplete="tel"
            required
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              label="Instagram"
              value={formData.instagram ?? ''}
              onChange={e => setFormData(prev => ({ ...prev, instagram: e.target.value }))}
              placeholder="@votre.nom"
              autoCapitalize="none"
            />
            <Input
              label="Facebook"
              value={formData.facebook ?? ''}
              onChange={e => setFormData(prev => ({ ...prev, facebook: e.target.value }))}
              placeholder="facebook.com/votre.nom"
              autoCapitalize="none"
            />
          </div>
          <p className="-mt-2 text-xs text-[var(--ink-500)]">Visible seulement par les organisateurs de vos sorties</p>
          <Select
            label="Wilaya"
            value={formData.wilaya_id ?? ''}
            onChange={e => setFormData(prev => ({ ...prev, wilaya_id: e.target.value ? Number(e.target.value) : null }))}
            options={WILAYAS.map(w => ({ value: w.id, label: w.name_fr }))}
            placeholder="Sélectionner"
          />
          <Textarea
            label="Bio"
            value={formData.bio ?? ''}
            onChange={e => setFormData(prev => ({ ...prev, bio: e.target.value }))}
            placeholder="Parlez-vous de vous..."
            rows={3}
          />
          <div className="border-t border-[var(--line)] pt-4">
            <h4 className="mb-3 font-semibold text-[var(--ink-950)]">Contact d&apos;urgence (pour les voyages)</h4>
            <div className="grid sm:grid-cols-2 gap-3">
              <Input
                label="Nom"
                value={formData.emergency_contact_name ?? ''}
                onChange={e => setFormData(prev => ({ ...prev, emergency_contact_name: e.target.value }))}
              />
              <Input
                label="Téléphone"
                value={formData.emergency_contact_phone ?? ''}
                onChange={e => setFormData(prev => ({ ...prev, emergency_contact_phone: e.target.value }))}
              />
            </div>
          </div>
          <div className="flex gap-3 justify-end pt-2">
            <Button variant="ghost" onClick={() => setEditMode(false)}>Annuler</Button>
            <Button onClick={handleSave} loading={loading}>Sauvegarder</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
