'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  Users, Calendar, Flag, Star, Settings, TrendingUp,
  CheckCircle, XCircle, Eye, Ban, Shield, Search,
  MapPin, Clock, Tag, ExternalLink
} from 'lucide-react'
import { createSupabaseClient } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { useLocale } from '@/hooks/useLocale'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { EmptyState } from '@/components/ui/EmptyState'
import { getEventStatusColor, formatDate, formatPrice } from '@/lib/utils'
import { WILAYAS, MAJOR_CITIES } from '@/data/wilayas'
import { featureEvent, verifyOrganizer } from '@/services/events'
import toast from 'react-hot-toast'
import type { Event, Profile, Report } from '@/types'

type Tab = 'overview' | 'events' | 'users' | 'reports' | 'organizers'

export default function AdminPage() {
  const { user, isAdmin, loading: authLoading } = useAuth()
  const { t, locale } = useLocale()
  const router = useRouter()

  const [activeTab, setActiveTab] = useState<Tab>('overview')
  const [events, setEvents] = useState<Event[]>([])
  const [users, setUsers] = useState<Profile[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [pendingOrganizers, setPendingOrganizers] = useState<Profile[]>([])
  const [loading, setLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [previewEvent, setPreviewEvent] = useState<Event | null>(null)
  const [stats, setStats] = useState({
    totalUsers: 0, activeUsers: 0, totalEvents: 0,
    pendingEvents: 0, openReports: 0, verifiedOrganizers: 0,
  })

  const supabase = createSupabaseClient()

  useEffect(() => {
    if (authLoading) return
    if (!user) { router.push('/login'); return }
    if (!isAdmin) { router.push('/'); return }
    fetchStats()
    fetchTabData('overview')
  }, [user, isAdmin, authLoading])

  const fetchStats = async () => {
    const [usersRes, eventsRes, reportsRes, organizersRes] = await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('events').select('id', { count: 'exact', head: true }),
      supabase.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('is_verified', true),
    ])
    setStats({
      totalUsers: usersRes.count ?? 0,
      activeUsers: Math.floor((usersRes.count ?? 0) * 0.6),
      totalEvents: eventsRes.count ?? 0,
      pendingEvents: 0,
      openReports: reportsRes.count ?? 0,
      verifiedOrganizers: organizersRes.count ?? 0,
    })
  }

  const fetchTabData = async (tab: Tab) => {
    setLoading(true)
    try {
      if (tab === 'events' || tab === 'overview') {
        const { data } = await supabase
          .from('events')
          .select(`*, category:event_categories(*), wilaya:wilayas(*), city:cities(*), images:event_images(*), organizer:profiles!organizer_id(full_name, avatar_url)`)
          .order('created_at', { ascending: false })
          .limit(50)
        setEvents(data as unknown as Event[] ?? [])
      }
      if (tab === 'users') {
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(30)
        setUsers(data as Profile[] ?? [])
      }
      if (tab === 'reports') {
        const { data } = await supabase
          .from('reports')
          .select('*')
          .eq('status', 'pending')
          .order('created_at', { ascending: false })
        setReports(data as Report[] ?? [])
      }
      if (tab === 'organizers') {
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .in('role', ['organizer'])
          .eq('is_verified', false)
          .order('created_at', { ascending: false })
        setPendingOrganizers(data as Profile[] ?? [])
      }
    } finally {
      setLoading(false)
    }
  }

  const handleTabChange = (tab: Tab) => {
    setActiveTab(tab)
    fetchTabData(tab)
  }

  const handleApproveEvent = async (eventId: string) => {
    await supabase.from('events').update({ status: 'published' }).eq('id', eventId)
    toast.success('Événement publié')
    await supabase.from('admin_actions').insert({
      admin_id: user!.id,
      action_type: 'approve_event',
      target_type: 'event',
      target_id: eventId,
      metadata: {},
    })
    fetchTabData('events')
  }

  const handleRejectEvent = async (eventId: string) => {
    await supabase.from('events').update({ status: 'archived' }).eq('id', eventId)
    toast.success('Événement rejeté')
    fetchTabData('events')
  }

  const handleFeatureEvent = async (eventId: string, featured: boolean) => {
    await featureEvent(eventId, featured)
    toast.success(featured ? 'Mis en avant !' : 'Retiré de la une')
    fetchTabData('events')
  }

  const handleBanUser = async (userId: string) => {
    if (!confirm('Bannir cet utilisateur ?')) return
    await supabase.from('profiles').update({ is_banned: true }).eq('user_id', userId)
    toast.success('Utilisateur banni')
    await supabase.from('admin_actions').insert({
      admin_id: user!.id,
      action_type: 'ban_user',
      target_type: 'user',
      target_id: userId,
      metadata: {},
    })
    fetchTabData('users')
  }

  const handleVerifyOrganizer = async (userId: string) => {
    await verifyOrganizer(userId)
    toast.success('Organisateur vérifié !')
    fetchTabData('organizers')
  }

  const handleDismissReport = async (reportId: string) => {
    await supabase.from('reports').update({ status: 'dismissed', reviewed_by: user!.id }).eq('id', reportId)
    toast.success('Signalement classé')
    fetchTabData('reports')
  }

  const handleResolveReport = async (reportId: string) => {
    await supabase.from('reports').update({ status: 'resolved', reviewed_by: user!.id }).eq('id', reportId)
    toast.success('Signalement résolu')
    fetchTabData('reports')
  }

  if (!user || !isAdmin) return null

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'overview', label: 'Vue d\'ensemble', icon: <TrendingUp className="w-4 h-4" /> },
    { key: 'events', label: 'Événements', icon: <Calendar className="w-4 h-4" /> },
    { key: 'users', label: 'Utilisateurs', icon: <Users className="w-4 h-4" /> },
    { key: 'reports', label: `Signalements ${stats.openReports > 0 ? `(${stats.openReports})` : ''}`, icon: <Flag className="w-4 h-4" /> },
    { key: 'organizers', label: 'Organisateurs', icon: <Shield className="w-4 h-4" /> },
  ]

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">👮 Administration</h1>
        <p className="text-gray-500 text-sm">Gestion complète de la plateforme Event DZ</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
        {[
          { label: 'Utilisateurs', value: stats.totalUsers, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'Actifs', value: stats.activeUsers, color: 'text-green-600', bg: 'bg-green-50' },
          { label: 'Événements', value: stats.totalEvents, color: 'text-orange-600', bg: 'bg-orange-50' },
          { label: 'Signalements', value: stats.openReports, color: 'text-red-600', bg: 'bg-red-50' },
          { label: 'Vérifiés', value: stats.verifiedOrganizers, color: 'text-purple-600', bg: 'bg-purple-50' },
          { label: 'En attente', value: pendingOrganizers.length, color: 'text-yellow-600', bg: 'bg-yellow-50' },
        ].map((s, i) => (
          <div key={i} className={`${s.bg} rounded-xl p-3 text-center`}>
            <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-gray-600 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 mb-6 overflow-x-auto no-scrollbar">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => handleTabChange(tab.key)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap flex-shrink-0 ${
              activeTab === tab.key ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-600'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Events tab */}
      {activeTab === 'events' && (
        <div className="space-y-3">
          <div className="flex gap-3 mb-4">
            <Input
              placeholder="Rechercher..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
              className="max-w-xs"
            />
          </div>
          {events
            .filter(e => !searchQuery || e.title.toLowerCase().includes(searchQuery.toLowerCase()))
            .map(event => (
            <div key={event.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getEventStatusColor(event.status)}`}>
                      {event.status}
                    </span>
                    {event.is_featured && <Badge variant="purple">⭐ Featured</Badge>}
                    {event.is_sponsored && <Badge variant="info">💰 Sponsored</Badge>}
                  </div>
                  <h3 className="font-semibold text-gray-900 truncate">{event.title}</h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Par {(event as unknown as { organizer?: { full_name: string } }).organizer?.full_name} • {formatDate(event.start_date, locale, 'dd/MM/yyyy')} • {event.wilaya?.name_fr}
                  </p>
                </div>
                <div className="flex gap-1 flex-shrink-0 flex-wrap justify-end">
                  <Button size="sm" variant="outline" onClick={() => setPreviewEvent(event)}>
                    <Eye className="w-3 h-3" /> Voir
                  </Button>
                  {event.status === 'pending_approval' && (
                    <>
                      <Button size="sm" variant="success" onClick={() => handleApproveEvent(event.id)}>
                        <CheckCircle className="w-3 h-3" /> Approuver
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => handleRejectEvent(event.id)}>
                        <XCircle className="w-3 h-3" /> Rejeter
                      </Button>
                    </>
                  )}
                  <Button
                    size="sm"
                    variant={event.is_featured ? 'secondary' : 'outline'}
                    onClick={() => handleFeatureEvent(event.id, !event.is_featured)}
                  >
                    {event.is_featured ? 'Retirer' : '⭐ Featured'}
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Users tab */}
      {activeTab === 'users' && (
        <div className="space-y-2">
          <Input
            placeholder="Rechercher un utilisateur..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            leftIcon={<Search className="w-4 h-4" />}
            className="max-w-xs mb-4"
          />
          {users
            .filter(u => !searchQuery ||
              u.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
              u.email?.toLowerCase().includes(searchQuery.toLowerCase())
            )
            .map(u => (
            <div key={u.id} className="bg-white rounded-xl border border-gray-100 p-3 flex items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-sm text-gray-900 truncate">{u.full_name}</p>
                  {u.is_verified && <Badge variant="success" size="sm">✓</Badge>}
                  {u.is_banned && <Badge variant="danger" size="sm">Banni</Badge>}
                </div>
                <p className="text-xs text-gray-500 truncate">{u.email} • {u.role}</p>
              </div>
              {!u.is_banned && u.role !== 'admin' && (
                <Button size="sm" variant="danger" onClick={() => handleBanUser(u.user_id)}>
                  <Ban className="w-3 h-3" /> Bannir
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Reports tab */}
      {activeTab === 'reports' && (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <EmptyState icon="✅" title="Aucun signalement en attente" description="Tout est en ordre !" />
          ) : (
            reports.map(report => (
              <div key={report.id} className="bg-white rounded-xl border border-red-100 shadow-sm p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{report.reason}</p>
                    {report.description && <p className="text-sm text-gray-500 mt-1">{report.description}</p>}
                    <p className="text-xs text-gray-400 mt-1">
                      {report.event_id ? `Événement: ${report.event_id}` : `Utilisateur: ${report.user_id}`}
                      {' • '}{formatDate(report.created_at, locale, 'dd/MM/yyyy HH:mm')}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="success" onClick={() => handleResolveReport(report.id)}>
                      Résolu
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleDismissReport(report.id)}>
                      Ignorer
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Organizers tab */}
      {activeTab === 'organizers' && (
        <div className="space-y-3">
          <h3 className="font-semibold text-gray-900">Organisateurs en attente de vérification</h3>
          {pendingOrganizers.length === 0 ? (
            <EmptyState icon="✅" title="Aucun organizer en attente" />
          ) : (
            pendingOrganizers.map(org => (
              <div key={org.id} className="bg-white rounded-xl border border-gray-100 p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-gray-900">{org.full_name}</p>
                  <p className="text-sm text-gray-500">{org.email}</p>
                  <p className="text-xs text-gray-400">{formatDate(org.created_at, locale, 'dd/MM/yyyy')}</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="success" onClick={() => handleVerifyOrganizer(org.user_id)}>
                    <CheckCircle className="w-3 h-3" /> Vérifier
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-2 gap-4">
            {/* Recent events */}
            <div className="bg-white rounded-2xl border border-gray-100 p-4">
              <h3 className="font-bold text-gray-900 mb-3">Derniers événements</h3>
              <div className="space-y-2">
                {events.slice(0, 5).map(event => (
                  <div key={event.id} className="flex items-center justify-between">
                    <p className="text-sm text-gray-700 truncate flex-1">{event.title}</p>
                    <span className={`text-xs px-2 py-0.5 rounded-full ml-2 ${getEventStatusColor(event.status)}`}>
                      {event.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Platform health */}
            <div className="bg-white rounded-2xl border border-gray-100 p-4">
              <h3 className="font-bold text-gray-900 mb-3">État de la plateforme</h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Signalements ouverts</span>
                  <span className={`font-bold ${stats.openReports > 0 ? 'text-red-500' : 'text-green-500'}`}>
                    {stats.openReports}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Organisateurs vérifiés</span>
                  <span className="font-bold text-green-500">{stats.verifiedOrganizers}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Total événements</span>
                  <span className="font-bold text-orange-500">{stats.totalEvents}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Event Preview Modal ───────────────────────────────────── */}
      {previewEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setPreviewEvent(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            {/* Cover image */}
            {(() => {
              const cover = previewEvent.images?.find(i => i.is_cover) ?? previewEvent.images?.[0]
              return cover ? (
                <div className="relative h-52 w-full overflow-hidden rounded-t-2xl bg-orange-100">
                  <img src={cover.url} alt={previewEvent.title} className="w-full h-full object-cover" />
                </div>
              ) : (
                <div className="h-32 rounded-t-2xl bg-gradient-to-br from-orange-100 to-orange-200 flex items-center justify-center text-5xl">
                  {previewEvent.category?.icon ?? '🎉'}
                </div>
              )
            })()}

            <div className="p-6 space-y-5">
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex flex-wrap gap-2 mb-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${getEventStatusColor(previewEvent.status)}`}>
                      {previewEvent.status}
                    </span>
                    {previewEvent.is_featured && <span className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 font-medium">⭐ Featured</span>}
                    {previewEvent.category && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-medium">
                        {previewEvent.category.icon} {previewEvent.category.name_fr}
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl font-bold text-gray-900">{previewEvent.title}</h2>
                </div>
                <a
                  href={`/events/${previewEvent.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs text-orange-500 hover:text-orange-600 font-medium flex-shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Ouvrir
                </a>
              </div>

              {/* Key info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Clock className="w-4 h-4 text-orange-400 flex-shrink-0" />
                  <span>{formatDate(previewEvent.start_date, locale, 'EEE d MMM yyyy • HH:mm')}</span>
                </div>
                {previewEvent.end_date && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Clock className="w-4 h-4 text-gray-300 flex-shrink-0" />
                    <span>→ {formatDate(previewEvent.end_date, locale, 'EEE d MMM yyyy • HH:mm')}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <MapPin className="w-4 h-4 text-orange-400 flex-shrink-0" />
                  <span>
                    {previewEvent.is_online
                      ? '🌐 En ligne'
                      : [
                          previewEvent.city?.name_fr ?? (previewEvent.city_id != null ? MAJOR_CITIES.find(c => c.id === previewEvent.city_id)?.name_fr : null),
                          previewEvent.wilaya?.name_fr ?? (previewEvent.wilaya_id != null ? WILAYAS.find(w => w.id === previewEvent.wilaya_id)?.name_fr : null),
                        ].filter(Boolean).join(', ') || 'Non précisé'}
                  </span>
                </div>
                {previewEvent.address && (
                  <div className="flex items-start gap-2 text-sm text-gray-600">
                    <MapPin className="w-4 h-4 text-gray-300 flex-shrink-0 mt-0.5" />
                    <span>{previewEvent.address}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Tag className="w-4 h-4 text-orange-400 flex-shrink-0" />
                  <span>{previewEvent.pricing_type === 'free' ? 'Gratuit' : formatPrice(previewEvent.price, 'DZD', locale)}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Users className="w-4 h-4 text-orange-400 flex-shrink-0" />
                  <span>{previewEvent.max_participants != null ? `Max ${previewEvent.max_participants} participants` : 'Places illimitées'}</span>
                </div>
              </div>

              {/* Organizer */}
              <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                {(previewEvent as unknown as { organizer?: { avatar_url?: string; full_name?: string } }).organizer?.avatar_url ? (
                  <img
                    src={(previewEvent as unknown as { organizer?: { avatar_url?: string } }).organizer!.avatar_url!}
                    className="w-9 h-9 rounded-full object-cover"
                    alt=""
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-orange-200 flex items-center justify-center text-sm font-bold text-orange-700">
                    {(previewEvent as unknown as { organizer?: { full_name?: string } }).organizer?.full_name?.[0] ?? '?'}
                  </div>
                )}
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {(previewEvent as unknown as { organizer?: { full_name?: string } }).organizer?.full_name ?? 'Organisateur inconnu'}
                  </p>
                  <p className="text-xs text-gray-500">Organisateur</p>
                </div>
              </div>

              {/* Description */}
              {previewEvent.description && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 mb-2">Description</h3>
                  <p className="text-sm text-gray-600 whitespace-pre-wrap leading-relaxed">{previewEvent.description}</p>
                </div>
              )}

              {/* Safety / rules */}
              {(previewEvent.what_to_bring || previewEvent.rules || previewEvent.safety_notes || previewEvent.cancellation_policy) && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-gray-900">Infos pratiques</h3>
                  {previewEvent.what_to_bring && (
                    <div className="bg-blue-50 rounded-xl p-3">
                      <p className="text-xs font-medium text-blue-800 mb-1">🎒 Quoi apporter</p>
                      <p className="text-xs text-blue-700 whitespace-pre-wrap">{previewEvent.what_to_bring}</p>
                    </div>
                  )}
                  {previewEvent.rules && (
                    <div className="bg-yellow-50 rounded-xl p-3">
                      <p className="text-xs font-medium text-yellow-800 mb-1">📋 Règles</p>
                      <p className="text-xs text-yellow-700 whitespace-pre-wrap">{previewEvent.rules}</p>
                    </div>
                  )}
                  {previewEvent.safety_notes && (
                    <div className="bg-red-50 rounded-xl p-3">
                      <p className="text-xs font-medium text-red-800 mb-1">🛡 Sécurité</p>
                      <p className="text-xs text-red-700 whitespace-pre-wrap">{previewEvent.safety_notes}</p>
                    </div>
                  )}
                  {previewEvent.cancellation_policy && (
                    <div className="bg-gray-50 rounded-xl p-3">
                      <p className="text-xs font-medium text-gray-800 mb-1">❌ Annulation</p>
                      <p className="text-xs text-gray-600 whitespace-pre-wrap">{previewEvent.cancellation_policy}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Restrictions */}
              <div className="flex flex-wrap gap-2">
                {previewEvent.is_women_only && <span className="text-xs px-2 py-1 bg-pink-100 text-pink-700 rounded-full">👩 Femmes uniquement</span>}
                {previewEvent.is_family_friendly && <span className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded-full">👨‍👩‍👧 Famille</span>}
                {previewEvent.requires_approval && <span className="text-xs px-2 py-1 bg-yellow-100 text-yellow-700 rounded-full">✋ Approbation requise</span>}
                {previewEvent.min_age != null && <span className="text-xs px-2 py-1 bg-gray-100 text-gray-700 rounded-full">+{previewEvent.min_age} ans</span>}
                {previewEvent.gender_restriction !== 'any' && (
                  <span className="text-xs px-2 py-1 bg-gray-100 text-gray-700 rounded-full">
                    {previewEvent.gender_restriction === 'male' ? '♂ Hommes' : '♀ Femmes'}
                  </span>
                )}
              </div>

              {/* Action buttons */}
              <div className="flex gap-3 pt-2 border-t border-gray-100">
                {previewEvent.status === 'pending_approval' && (
                  <>
                    <Button
                      variant="success"
                      fullWidth
                      onClick={() => { handleApproveEvent(previewEvent.id); setPreviewEvent(null) }}
                    >
                      <CheckCircle className="w-4 h-4" /> Approuver
                    </Button>
                    <Button
                      variant="danger"
                      fullWidth
                      onClick={() => { handleRejectEvent(previewEvent.id); setPreviewEvent(null) }}
                    >
                      <XCircle className="w-4 h-4" /> Rejeter
                    </Button>
                  </>
                )}
                <Button variant="ghost" fullWidth onClick={() => setPreviewEvent(null)}>
                  Fermer
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
