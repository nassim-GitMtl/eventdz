'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, Edit2, MapPin, Calendar, Globe } from 'lucide-react'
import { createSupabaseClient } from '@/lib/supabase'
import { uploadFile } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { useLocale } from '@/hooks/useLocale'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Input, Textarea, Select } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { EventCard } from '@/components/events/EventCard'
import { EventListSkeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { WILAYAS } from '@/data/wilayas'
import { formatDate } from '@/lib/utils'
import toast from 'react-hot-toast'
import type { Profile, Event } from '@/types'
import type { Locale } from '@/lib/i18n'

type Tab = 'joined' | 'created' | 'saved' | 'reviews'

export default function ProfilePage() {
  const { user, profile: authProfile, refreshProfile, loading: authLoading } = useAuth()
  const { t, locale, setLocale } = useLocale()
  const router = useRouter()

  const [activeTab, setActiveTab] = useState<Tab>('joined')
  const [editMode, setEditMode] = useState(false)
  const [loading, setLoading] = useState(false)
  const [eventsLoading, setEventsLoading] = useState(false)
  const [events, setEvents] = useState<Event[]>([])
  const [savedEvents, setSavedEvents] = useState<Event[]>([])
  const [joinedEvents, setJoinedEvents] = useState<Event[]>([])
  const [formData, setFormData] = useState<Partial<Profile>>({})
  const [supabase] = useState(() => createSupabaseClient())

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.push('/login')
      return
    }

    let isActive = true

    const loadJoinedEvents = async () => {
      setEventsLoading(true)
      try {
        const { data } = await supabase
          .from('event_participants')
          .select('event:events(*, category:event_categories(*), wilaya:wilayas(*), images:event_images(*))')
          .eq('user_id', user.id)
          .in('status', ['approved', 'confirmed', 'checked_in'])
          .order('created_at', { ascending: false })
          .limit(12)

        if (isActive) {
          setJoinedEvents(data?.map(d => d.event as unknown as Event).filter(Boolean) ?? [])
        }
      } finally {
        if (isActive) {
          setEventsLoading(false)
        }
      }
    }

    void loadJoinedEvents()

    return () => {
      isActive = false
    }
  }, [authLoading, router, supabase, user])

  const fetchTabData = async (tab: Tab) => {
    if (!user) return
    setEventsLoading(true)
    try {
      if (tab === 'joined') {
        const { data } = await supabase
          .from('event_participants')
          .select('event:events(*, category:event_categories(*), wilaya:wilayas(*), images:event_images(*))')
          .eq('user_id', user.id)
          .in('status', ['approved', 'confirmed', 'checked_in'])
          .order('created_at', { ascending: false })
          .limit(12)
        setJoinedEvents(data?.map(d => d.event as unknown as Event).filter(Boolean) ?? [])
      } else if (tab === 'created') {
        const { data } = await supabase
          .from('events')
          .select('*, category:event_categories(*), wilaya:wilayas(*), images:event_images(*)')
          .eq('organizer_id', user.id)
          .eq('status', 'published')
          .limit(12)
        setEvents(data as unknown as Event[] ?? [])
      } else if (tab === 'saved') {
        const { data } = await supabase
          .from('saved_events')
          .select('event:events(*, category:event_categories(*), wilaya:wilayas(*), images:event_images(*))')
          .eq('user_id', user.id)
          .limit(12)
        setSavedEvents(data?.map(d => d.event as unknown as Event).filter(Boolean) ?? [])
      }
    } finally {
      setEventsLoading(false)
    }
  }

  const handleTabChange = (tab: Tab) => {
    setActiveTab(tab)
    void fetchTabData(tab)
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
    if (file.size > 5 * 1024 * 1024) { toast.error('Image trop grande (max 5MB)'); return }

    try {
      const path = `avatars/${user.id}/${Date.now()}`
      const url = await uploadFile('avatars', path, file)
      await supabase.from('profiles').update({ avatar_url: url }).eq('user_id', user.id)
      await refreshProfile()
      toast.success('Photo mise à jour !')
    } catch { toast.error(t('somethingWentWrong')) }
  }

  const handleSave = async () => {
    if (!user) return
    setLoading(true)
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: formData.full_name,
          username: formData.username,
          phone: formData.phone,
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

  if (authLoading) return <div className="flex items-center justify-center min-h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500" /></div>
  if (!user) { router.push('/login'); return null }
  if (!authProfile) return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-4 text-gray-500">
      <p>Profil introuvable.</p>
      <button onClick={() => router.push('/')} className="text-orange-500 underline">Retour à l&apos;accueil</button>
    </div>
  )

  const displayedEvents = activeTab === 'joined' ? joinedEvents
    : activeTab === 'created' ? events
    : activeTab === 'saved' ? savedEvents
    : []

  return (
    <div className="app-page">
      <div className="app-frame px-4 py-5 sm:px-5 md:px-6 md:py-6">
      {/* Profile header */}
      <div className="app-pane p-6 mb-6">
        <div className="flex items-start gap-4">
          {/* Avatar */}
          <div className="relative flex-shrink-0">
            <Avatar src={authProfile.avatar_url} name={authProfile.full_name} size="xl" />
            <label className="absolute bottom-0 right-0 w-7 h-7 bg-orange-500 rounded-full flex items-center justify-center cursor-pointer shadow-md hover:bg-orange-600">
              <Camera className="w-3.5 h-3.5 text-white" />
              <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
            </label>
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-gray-900">{authProfile.full_name}</h1>
                <p className="text-gray-500 text-sm">@{authProfile.username}</p>
                <div className="flex flex-wrap gap-1 mt-2">
                  {authProfile.is_verified && <Badge variant="success">✓ Vérifié</Badge>}
                  <Badge variant={authProfile.role === 'admin' ? 'danger' : authProfile.role === 'verified_organizer' ? 'success' : 'default'}>
                    {authProfile.role === 'admin' ? '👮 Admin' : authProfile.role === 'verified_organizer' ? '🌟 Organisateur vérifié' : authProfile.role === 'organizer' ? '🎫 Organisateur' : '👤 Membre'}
                  </Badge>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={handleOpenEdit}>
                <Edit2 className="w-3.5 h-3.5" /> Modifier
              </Button>
            </div>

            {authProfile.bio && (
              <p className="text-gray-600 text-sm mt-3 leading-relaxed">{authProfile.bio}</p>
            )}

            <div className="flex flex-wrap gap-4 mt-3 text-sm text-gray-500">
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
      <div className="app-pane-soft mb-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-gray-700">
          <Globe className="w-4 h-4" />
          <span className="text-sm font-medium">Langue de l&apos;interface</span>
        </div>
        <div className="flex gap-2">
          {(['fr', 'ar', 'en'] as Locale[]).map(lang => (
            <button
              key={lang}
              onClick={() => setLocale(lang)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                locale === lang ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {lang === 'fr' ? '🇫🇷 FR' : lang === 'ar' ? '🇩🇿 AR' : '🇬🇧 EN'}
            </button>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex gap-1 rounded-[24px] border border-[rgba(140,108,76,0.12)] bg-[rgba(255,248,241,0.9)] p-1.5">
        {[
          { key: 'joined' as Tab, label: 'Rejoints' },
          { key: 'created' as Tab, label: 'Créés' },
          { key: 'saved' as Tab, label: 'Sauvegardés' },
          { key: 'reviews' as Tab, label: 'Avis' },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => handleTabChange(tab.key)}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === tab.key ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-600'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Events grid */}
      {eventsLoading ? <EventListSkeleton count={6} /> :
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
            activeTab === 'created' ? 'Créez votre premier événement.' :
            'Sauvegardez les événements qui vous intéressent.'
          }
          action={
            activeTab === 'joined' ? { label: 'Explorer', onClick: () => router.push('/explore') } :
            activeTab === 'created' ? { label: 'Créer', onClick: () => router.push('/events/create') } :
            { label: 'Explorer', onClick: () => router.push('/explore') }
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {displayedEvents.map(event => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}
      </div>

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
          />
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
          <div className="border-t pt-4">
            <h4 className="font-medium text-gray-900 mb-3">Contact d&apos;urgence (pour les voyages)</h4>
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
