'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Calendar, Users, Star, DollarSign, PlusCircle,
  Edit, Trash2, Eye, Copy, BarChart2, Megaphone, CheckSquare
} from 'lucide-react'
import { createSupabaseClient } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { useLocale } from '@/hooks/useLocale'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { EventCard } from '@/components/events/EventCard'
import { EventListSkeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { formatDate, formatPrice, downloadCSV, getEventStatusColor } from '@/lib/utils'
import { getEventParticipants, approveParticipant, rejectParticipant, checkInParticipant, confirmPayment, createAnnouncement } from '@/services/events'
import { Modal } from '@/components/ui/Modal'
import { Textarea } from '@/components/ui/Input'
import { Input } from '@/components/ui/Input'
import toast from 'react-hot-toast'
import type { Event, EventParticipant } from '@/types'

type Tab = 'events' | 'drafts' | 'participants' | 'revenue' | 'reviews' | 'analytics'

export default function DashboardPage() {
  const { user, profile, isOrganizer, loading: authLoading } = useAuth()
  const { t, locale } = useLocale()
  const router = useRouter()

  const [activeTab, setActiveTab] = useState<Tab>('events')
  const [events, setEvents] = useState<Event[]>([])
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)
  const [participants, setParticipants] = useState<EventParticipant[]>([])
  const [loading, setLoading] = useState(true)
  const [participantsLoading, setParticipantsLoading] = useState(false)
  const [announcementModal, setAnnouncementModal] = useState(false)
  const [announcement, setAnnouncement] = useState({ title: '', content: '' })
  const [searchParticipant, setSearchParticipant] = useState('')

  const supabase = createSupabaseClient()

  useEffect(() => {
    if (authLoading) return
    if (!user) { router.push('/login'); return }
    fetchEvents()
  }, [user, authLoading])

  useEffect(() => {
    if (selectedEvent) loadParticipants(selectedEvent.id)
  }, [selectedEvent])

  const fetchEvents = async () => {
    if (!user) return
    setLoading(true)
    try {
      const { data } = await supabase
        .from('events')
        .select(`
          *,
          category:event_categories(*),
          wilaya:wilayas(*),
          images:event_images(*)
        `)
        .eq('organizer_id', user.id)
        .order('created_at', { ascending: false })
      setEvents((data as unknown as Event[]) ?? [])
    } finally {
      setLoading(false)
    }
  }

  const loadParticipants = async (eventId: string) => {
    setParticipantsLoading(true)
    try {
      const data = await getEventParticipants(eventId)
      setParticipants(data)
    } finally {
      setParticipantsLoading(false)
    }
  }

  const publishedEvents = events.filter(e => !['draft', 'pending_approval', 'archived'].includes(e.status))
  const drafts = events.filter(e => ['draft', 'pending_approval'].includes(e.status))
  const totalRevenue = events.reduce((sum, e) => sum + (e.price * e.current_participants), 0)
  const totalParticipants = events.reduce((sum, e) => sum + e.current_participants, 0)

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'events', label: t('myEvents'), icon: <Calendar className="w-4 h-4" /> },
    { key: 'drafts', label: t('drafts'), icon: <Edit className="w-4 h-4" /> },
    { key: 'participants', label: t('participants'), icon: <Users className="w-4 h-4" /> },
    { key: 'revenue', label: t('revenue'), icon: <DollarSign className="w-4 h-4" /> },
    { key: 'reviews', label: t('reviews'), icon: <Star className="w-4 h-4" /> },
    { key: 'analytics', label: t('analytics'), icon: <BarChart2 className="w-4 h-4" /> },
  ]

  const filteredParticipants = participants.filter(p =>
    !searchParticipant || p.profile?.full_name?.toLowerCase().includes(searchParticipant.toLowerCase()) ||
    p.profile?.email?.toLowerCase().includes(searchParticipant.toLowerCase())
  )

  const handleApprove = async (id: string) => {
    try {
      await approveParticipant(id)
      toast.success('Participant approuvé')
      if (selectedEvent) loadParticipants(selectedEvent.id)
    } catch { toast.error(t('somethingWentWrong')) }
  }

  const handleReject = async (id: string) => {
    try {
      await rejectParticipant(id)
      toast.success('Participant rejeté')
      if (selectedEvent) loadParticipants(selectedEvent.id)
    } catch { toast.error(t('somethingWentWrong')) }
  }

  const handleCheckIn = async (id: string) => {
    try {
      await checkInParticipant(id)
      toast.success('Présence enregistrée !')
      if (selectedEvent) loadParticipants(selectedEvent.id)
    } catch { toast.error(t('somethingWentWrong')) }
  }

  const handleConfirmPayment = async (id: string) => {
    try {
      await confirmPayment(id)
      toast.success('Paiement confirmé')
      if (selectedEvent) loadParticipants(selectedEvent.id)
    } catch { toast.error(t('somethingWentWrong')) }
  }

  const handleExportCSV = () => {
    const data = filteredParticipants.map(p => ({
      Nom: p.profile?.full_name ?? '',
      Email: p.profile?.email ?? '',
      Téléphone: p.profile?.phone ?? '',
      Statut: p.status,
      Paiement: p.payment_status ?? 'N/A',
      "Date d'inscription": formatDate(p.created_at, locale),
      "Contact urgence": p.emergency_contact_name ?? '',
    }))
    downloadCSV(data, `participants-${selectedEvent?.title}.csv`)
  }

  const handleAnnouncement = async () => {
    if (!user || !selectedEvent || !announcement.title || !announcement.content) return
    try {
      await createAnnouncement(selectedEvent.id, user.id, announcement.title, announcement.content)
      toast.success('Annonce envoyée aux participants !')
      setAnnouncementModal(false)
      setAnnouncement({ title: '', content: '' })
    } catch { toast.error(t('somethingWentWrong')) }
  }

  const handleDuplicateEvent = async (event: Event) => {
    try {
      // Strip joined/computed fields; only keep DB columns
      const insertData = {
        organizer_id: event.organizer_id,
        category_id: event.category_id,
        title: `${event.title} (copie)`,
        slug: `${event.slug}-copy-${Date.now()}`,
        description: event.description,
        short_description: event.short_description,
        language: event.language,
        status: 'draft' as const,
        is_featured: false,
        is_sponsored: false,
        is_online: event.is_online,
        online_link: event.online_link,
        wilaya_id: event.wilaya_id,
        city_id: event.city_id,
        address: event.address,
        meeting_point: event.meeting_point,
        maps_link: event.maps_link,
        start_date: event.start_date,
        end_date: event.end_date,
        is_recurring: event.is_recurring,
        recurrence_rule: (event as unknown as Record<string, unknown>).recurrence_rule as string | null,
        pricing_type: event.pricing_type,
        price: event.price,
        deposit_amount: event.deposit_amount,
        payment_methods: event.payment_methods,
        payment_instructions: event.payment_instructions,
        max_participants: event.max_participants,
        waitlist_enabled: event.waitlist_enabled,
        requires_approval: event.requires_approval,
        gender_restriction: event.gender_restriction,
        min_age: event.min_age,
        max_age: event.max_age,
        is_family_friendly: event.is_family_friendly,
        is_women_only: event.is_women_only,
        requires_emergency_contact: event.requires_emergency_contact,
        what_to_bring: event.what_to_bring,
        rules: event.rules,
        cancellation_policy: event.cancellation_policy,
        safety_notes: event.safety_notes,
        what_is_included: (event as unknown as Record<string, unknown>).what_is_included as string | null,
        tags: event.tags,
        current_participants: 0,
        views_count: 0,
        saves_count: 0,
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await supabase.from('events').insert(insertData as any).select().single()
      toast.success('Événement dupliqué !')
      fetchEvents()
    } catch { toast.error(t('somethingWentWrong')) }
  }

  const handleDeleteEvent = async (eventId: string) => {
    if (!confirm('Supprimer cet événement ?')) return
    try {
      await supabase.from('events').delete().eq('id', eventId)
      toast.success('Événement supprimé')
      fetchEvents()
    } catch { toast.error(t('somethingWentWrong')) }
  }

  if (authLoading) return <div className="flex items-center justify-center min-h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500" /></div>
  if (!user) return null

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Mon Dashboard</h1>
          <p className="text-gray-500 text-sm mt-0.5">
            {profile?.role === 'verified_organizer' ? '✅ Organisateur vérifié' : `Bonjour, ${profile?.full_name}`}
          </p>
        </div>
        <Link href="/events/create">
          <Button>
            <PlusCircle className="w-4 h-4" />
            {t('createEvent')}
          </Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Événements', value: publishedEvents.length, icon: '📅', color: 'orange' },
          { label: 'Participants', value: totalParticipants, icon: '👥', color: 'blue' },
          { label: 'Revenus', value: `${totalRevenue.toLocaleString()} DZD`, icon: '💰', color: 'green' },
          { label: 'En attente', value: drafts.length, icon: '⏳', color: 'purple' },
        ].map((stat, i) => (
          <div key={i} className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-2xl">{stat.icon}</span>
            </div>
            <p className="text-xl font-bold text-gray-900">{stat.value}</p>
            <p className="text-xs text-gray-500">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 mb-6 overflow-x-auto no-scrollbar">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap flex-shrink-0 ${
              activeTab === tab.key
                ? 'bg-white text-orange-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 'events' && (
        <div>
          {loading ? <EventListSkeleton count={4} /> :
          publishedEvents.length === 0 ? (
            <EmptyState
              icon="📅"
              title="Aucun événement publié"
              description="Créez votre premier événement et partagez-le avec la communauté."
              action={{ label: t('createEvent'), onClick: () => router.push('/events/create') }}
            />
          ) : (
            <div className="space-y-3">
              {publishedEvents.map(event => (
                <div key={event.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getEventStatusColor(event.status)}`}>
                          {event.status}
                        </span>
                        {event.is_featured && <span className="text-xs text-purple-600">⭐ Featured</span>}
                      </div>
                      <h3 className="font-semibold text-gray-900 truncate">{event.title}</h3>
                      <p className="text-sm text-gray-500 mt-0.5">
                        {formatDate(event.start_date, locale, 'EEE d MMM yyyy')} • {event.current_participants} participants
                      </p>
                    </div>
                    <div className="flex gap-1 flex-shrink-0">
                      <Link href={`/events/${event.id}`}>
                        <button className="p-2 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-100">
                          <Eye className="w-4 h-4" />
                        </button>
                      </Link>
                      <Link href={`/events/create?edit=${event.id}`}>
                        <button className="p-2 text-gray-400 hover:text-blue-600 rounded-lg hover:bg-blue-50">
                          <Edit className="w-4 h-4" />
                        </button>
                      </Link>
                      <button
                        onClick={() => handleDuplicateEvent(event)}
                        className="p-2 text-gray-400 hover:text-green-600 rounded-lg hover:bg-green-50"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => { setSelectedEvent(event); setActiveTab('participants') }}
                        className="p-2 text-gray-400 hover:text-orange-600 rounded-lg hover:bg-orange-50"
                      >
                        <Users className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'drafts' && (
        <div>
          {drafts.length === 0 ? (
            <EmptyState icon="📝" title="Aucun brouillon" />
          ) : (
            <div className="space-y-3">
              {drafts.map(event => (
                <div key={event.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <Badge variant={event.status === 'pending_approval' ? 'warning' : 'default'}>
                        {event.status === 'pending_approval' ? '⏳ En attente' : '📝 Brouillon'}
                      </Badge>
                      <h3 className="font-semibold text-gray-900 mt-1">{event.title}</h3>
                    </div>
                    <div className="flex gap-1">
                      <Link href={`/events/create?edit=${event.id}`}>
                        <Button size="sm" variant="outline"><Edit className="w-3 h-3" /> Modifier</Button>
                      </Link>
                      <button onClick={() => handleDeleteEvent(event.id)} className="p-2 text-red-400 hover:text-red-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'participants' && (
        <div>
          {/* Select event */}
          <div className="mb-4">
            <select
              value={selectedEvent?.id ?? ''}
              onChange={e => {
                const ev = events.find(ev => ev.id === e.target.value)
                setSelectedEvent(ev ?? null)
              }}
              className="w-full sm:w-auto text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:border-orange-400 bg-white"
            >
              <option value="">Sélectionner un événement</option>
              {events.map(ev => (
                <option key={ev.id} value={ev.id}>{ev.title}</option>
              ))}
            </select>
          </div>

          {selectedEvent && (
            <>
              <div className="flex flex-wrap gap-2 mb-4">
                <Input
                  placeholder="Rechercher un participant..."
                  value={searchParticipant}
                  onChange={e => setSearchParticipant(e.target.value)}
                  className="w-full sm:w-64"
                />
                <Button variant="outline" size="sm" onClick={handleExportCSV}>
                  📥 Exporter CSV
                </Button>
                <Button size="sm" onClick={() => setAnnouncementModal(true)}>
                  <Megaphone className="w-3 h-3" /> Annonce
                </Button>
              </div>

              {participantsLoading ? (
                <div className="text-center py-8 text-gray-400">Chargement...</div>
              ) : filteredParticipants.length === 0 ? (
                <EmptyState icon="👥" title="Aucun participant" />
              ) : (
                <div className="space-y-2">
                  {filteredParticipants.map(p => (
                    <div key={p.id} className="bg-white rounded-xl border border-gray-100 p-3 flex items-center justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm text-gray-900 truncate">{p.profile?.full_name}</p>
                        <p className="text-xs text-gray-500 truncate">{p.profile?.email}</p>
                        <div className="flex gap-1 mt-1">
                          <Badge
                            variant={
                              p.status === 'approved' || p.status === 'confirmed' ? 'success' :
                              p.status === 'pending' ? 'warning' :
                              p.status === 'rejected' || p.status === 'cancelled' ? 'danger' :
                              p.status === 'checked_in' ? 'info' : 'default'
                            }
                          >
                            {p.status}
                          </Badge>
                          {p.payment_status && (
                            <Badge variant={p.payment_status === 'confirmed' ? 'success' : 'warning'}>
                              💳 {p.payment_status}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-1 flex-shrink-0">
                        {p.status === 'pending' && (
                          <>
                            <Button size="sm" variant="success" onClick={() => handleApprove(p.id)}>✓</Button>
                            <Button size="sm" variant="danger" onClick={() => handleReject(p.id)}>✗</Button>
                          </>
                        )}
                        {p.payment_status === 'proof_uploaded' && (
                          <Button size="sm" onClick={() => handleConfirmPayment(p.id)}>💳 Confirmer</Button>
                        )}
                        {(p.status === 'approved' || p.status === 'confirmed') && (
                          <Button size="sm" variant="secondary" onClick={() => handleCheckIn(p.id)}>
                            <CheckSquare className="w-3 h-3" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'revenue' && (
        <div className="space-y-4">
          <div className="bg-gradient-to-br from-green-500 to-emerald-600 text-white rounded-2xl p-6 text-center">
            <p className="text-sm opacity-80 mb-1">Revenus totaux estimés</p>
            <p className="text-4xl font-bold">{totalRevenue.toLocaleString()} DZD</p>
            <p className="text-sm opacity-70 mt-1">Basé sur {totalParticipants} participants</p>
          </div>
          <div className="space-y-2">
            {publishedEvents.filter(e => e.pricing_type !== 'free').map(event => (
              <div key={event.id} className="bg-white rounded-xl border border-gray-100 p-4 flex justify-between items-center">
                <div>
                  <p className="font-medium text-gray-900">{event.title}</p>
                  <p className="text-sm text-gray-500">{event.current_participants} participants × {event.price} DZD</p>
                </div>
                <p className="font-bold text-green-600">{(event.price * event.current_participants).toLocaleString()} DZD</p>
              </div>
            ))}
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <p className="text-sm text-amber-700">
              💡 Les revenus affichés sont des estimations. Le suivi précis des paiements est disponible dans la section Participants.
            </p>
          </div>
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {[
              { label: 'Vues totales', value: events.reduce((s, e) => s + (e.views_count ?? 0), 0), icon: '👁' },
              { label: 'Sauvegardes', value: events.reduce((s, e) => s + (e.saves_count ?? 0), 0), icon: '❤️' },
              { label: 'Taux de remplissage', value: publishedEvents.length > 0 ? `${Math.round((totalParticipants / publishedEvents.reduce((s, e) => s + (e.max_participants ?? 0), 1)) * 100)}%` : '0%', icon: '📊' },
            ].map((stat, i) => (
              <div key={i} className="bg-white rounded-xl border border-gray-100 p-4 text-center">
                <span className="text-3xl">{stat.icon}</span>
                <p className="text-2xl font-bold text-gray-900 mt-2">{stat.value}</p>
                <p className="text-xs text-gray-500">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Announcement modal */}
      <Modal
        isOpen={announcementModal}
        onClose={() => setAnnouncementModal(false)}
        title="📢 Envoyer une annonce"
        size="md"
      >
        <div className="space-y-3">
          <Input
            label="Titre"
            value={announcement.title}
            onChange={e => setAnnouncement(prev => ({ ...prev, title: e.target.value }))}
            placeholder="Ex: Changement de lieu..."
          />
          <Textarea
            label="Message"
            value={announcement.content}
            onChange={e => setAnnouncement(prev => ({ ...prev, content: e.target.value }))}
            placeholder="Votre message aux participants..."
            rows={4}
          />
          <Button fullWidth onClick={handleAnnouncement} disabled={!announcement.title || !announcement.content}>
            Envoyer à tous les participants
          </Button>
        </div>
      </Modal>
    </div>
  )
}
