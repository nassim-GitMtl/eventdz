'use client'

import { CategoryIcon } from '@/components/events/CategoryIcon'
import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import {
  Users, Calendar, Flag, Star, CheckCircle, XCircle,
  Eye, Ban, Shield, Search, MapPin, Clock, Tag, ExternalLink,
  UserPlus, Bell, Settings, Activity, RefreshCw,
  BarChart2, Zap, AlertTriangle, Mail, ArrowUpRight, Hash,
  ToggleRight, Hourglass, ShieldCheck
} from 'lucide-react'
import { createSupabaseClient } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { useLocale } from '@/hooks/useLocale'
import { Button } from '@/components/ui/Button'
import { VerifiedBadge, Badge } from '@/components/ui/Badge'
import { Input } from '@/components/ui/Input'
import { Modal, ConfirmModal } from '@/components/ui/Modal'
import { EmptyState } from '@/components/ui/EmptyState'
import { OrganizerAccessRequests } from '@/components/admin/OrganizerAccessRequests'
import { RuntimeErrors } from '@/components/admin/RuntimeErrors'
import { getEventStatusColor, formatDate, formatPrice } from '@/lib/utils'
import { WILAYAS } from '@/data/wilayas'
import { featureEvent, verifyOrganizer, createNotification, notifiedOk } from '@/services/events'
import toast from 'react-hot-toast'
import type { Event, Profile, Report, AdminAction, UserRole } from '@/types'

type Tab = 'overview' | 'events' | 'users' | 'reports' | 'organizers' | 'logs' | 'settings' | 'monitoring'
type EventFilter = 'all' | 'pending_approval' | 'published' | 'archived' | 'draft'

const ROLES: { value: UserRole; label: string; color: string }[] = [
  { value: 'user',              label: 'Utilisateur',        color: 'text-[var(--ink-700)]' },
  { value: 'organizer',        label: 'Organisateur',       color: 'text-[var(--brand-dark)]' },
  { value: 'verified_organizer', label: 'Orga. vérifié',  color: 'text-[#16a34a]' },
  { value: 'admin',            label: 'Admin',              color: 'text-[#7c3aed]' },
]

export default function AdminPage() {
  const { user, isAdmin, loading: authLoading } = useAuth()
  const { locale } = useLocale()
  const router = useRouter()
  const supabase = createSupabaseClient()

  // ── Tab & search ──────────────────────────────────────────────
  const [activeTab, setActiveTab]         = useState<Tab>('overview')
  const [searchQuery, setSearchQuery]     = useState('')
  const [eventFilter, setEventFilter]     = useState<EventFilter>('all')

  // ── Data ──────────────────────────────────────────────────────
  const [events, setEvents]               = useState<Event[]>([])
  const [users, setUsers]                 = useState<Profile[]>([])
  const [reports, setReports]             = useState<Report[]>([])
  const [pendingOrgs, setPendingOrgs]     = useState<Profile[]>([])
  const [allOrgs, setAllOrgs]             = useState<Profile[]>([])
  const [logs, setLogs]                   = useState<AdminAction[]>([])
  const [settings, setPlatSettings]      = useState<{ key: string; value: string; description: string | null }[]>([])
  const [loading, setLoading]             = useState(false)
  const [stats, setStats]                 = useState({
    totalUsers: 0, totalEvents: 0, pendingEvents: 0,
    openReports: 0, verifiedOrganizers: 0,
  })

  // ── Modals ────────────────────────────────────────────────────
  const [previewEvent, setPreviewEvent]   = useState<Event | null>(null)
  const [selectedUser, setSelectedUser]   = useState<Profile | null>(null)
  const [inviteOpen, setInviteOpen]       = useState(false)
  const [rejectOrgOpen, setRejectOrgOpen] = useState<Profile | null>(null)
  const [banConfirm, setBanConfirm]       = useState<Profile | null>(null)
  const [warnOpen, setWarnOpen]           = useState<Profile | null>(null)
  const [warnMsg, setWarnMsg]             = useState('')
  const [rejectReason, setRejectReason]   = useState('')

  // ── Invite form ───────────────────────────────────────────────
  const [inviteEmail, setInviteEmail]     = useState('')
  const [inviteName, setInviteName]       = useState('')
  const [inviteRole, setInviteRole]       = useState<UserRole>('user')
  const [inviteLoading, setInviteLoading] = useState(false)

  // ── Fetch helpers ─────────────────────────────────────────────
  const fetchStats = useCallback(async () => {
    const [usersRes, eventsRes, pendingRes, reportsRes, orgsRes] = await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('events').select('id', { count: 'exact', head: true }),
      supabase.from('events').select('id', { count: 'exact', head: true }).eq('status', 'pending_approval'),
      supabase.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('is_verified', true),
    ])
    const failed = [usersRes, eventsRes, pendingRes, reportsRes, orgsRes].find(result => result.error)
    if (failed) { toast.error('Impossible de charger les statistiques.'); return }
    setStats({
      totalUsers:        usersRes.count   ?? 0,
      totalEvents:       eventsRes.count  ?? 0,
      pendingEvents:     pendingRes.count ?? 0,
      openReports:       reportsRes.count ?? 0,
      verifiedOrganizers: orgsRes.count   ?? 0,
    })
  }, [supabase])

  const fetchTabData = useCallback(async (tab: Tab) => {
    setLoading(true)
    try {
      if (tab === 'overview' || tab === 'events') {
        const { data, error } = await supabase
          .from('events')
          .select(`*, category:event_categories(*), wilaya:wilayas(*), city:cities(*), images:event_images(*), organizer:profiles!organizer_id(id, full_name, avatar_url, is_verified)`)
          .order('created_at', { ascending: false })
          .limit(80)
        if (error) throw error
        setEvents(data as unknown as Event[] ?? [])
      }
      if (tab === 'users') {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100)
        if (error) throw error
        setUsers(data as Profile[] ?? [])
      }
      if (tab === 'reports') {
        const { data, error } = await supabase
          .from('reports')
          .select('*')
          .in('status', ['pending', 'reviewed'])
          .order('created_at', { ascending: false })
        if (error) throw error
        setReports(data as Report[] ?? [])
      }
      if (tab === 'organizers') {
        const [pending, all] = await Promise.all([
          supabase.from('profiles').select('*').eq('role', 'organizer').eq('is_verified', false).order('created_at', { ascending: false }),
          supabase.from('profiles').select('*').in('role', ['organizer', 'verified_organizer']).order('created_at', { ascending: false }).limit(50),
        ])
        if (pending.error) throw pending.error
        if (all.error) throw all.error
        setPendingOrgs(pending.data as Profile[] ?? [])
        setAllOrgs(all.data as Profile[] ?? [])
      }
      if (tab === 'logs') {
        const { data, error } = await supabase
          .from('admin_actions')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100)
        if (error) throw error
        setLogs(data as AdminAction[] ?? [])
      }
      if (tab === 'settings') {
        const { data, error } = await supabase.from('platform_settings').select('*').order('key')
        if (error) throw error
        setPlatSettings((data ?? []).map(d => ({ key: d.key, value: d.value, description: (d as { description?: string | null }).description ?? null })))
      }
    } catch {
      // Show a failure instead of an empty list that looks like "nothing to review".
      toast.error('Impossible de charger ces données. Réessayez.')
    } finally {
      setLoading(false)
    }
  }, [supabase])

  // ── Auth guard ────────────────────────────────────────────────
  useEffect(() => {
    if (authLoading) return
    if (!user) { router.push('/login'); return }
    if (!isAdmin) { router.push('/'); return }
    const requested = new URLSearchParams(window.location.search).get('tab')
    const initial: Tab = requested === 'events' || requested === 'organizers' || requested === 'monitoring' ? requested : 'overview'
    // One-time sync from the URL after hydration (?tab= links from notifications).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActiveTab(initial)
    void fetchStats()
    void fetchTabData(initial)
  }, [user, isAdmin, authLoading, router, fetchStats, fetchTabData])

  const handleTabChange = (tab: Tab) => {
    setActiveTab(tab)
    setSearchQuery('')
    fetchTabData(tab)
  }

  const logAction = async (actionType: string, targetType: string, targetId: string, meta: Record<string, unknown> = {}) => {
    await supabase.from('admin_actions').insert({
      admin_id: user!.id, action_type: actionType,
      target_type: targetType, target_id: targetId, metadata: meta,
    })
  }

  // ── Event actions ─────────────────────────────────────────────
  const handleApproveEvent = async (ev: Event) => {
    try {
      await supabase.from('events').update({ status: 'published' }).eq('id', ev.id).select('id').single().throwOnError()
      await logAction('approve_event', 'event', ev.id)
      const notified = await notifiedOk(createNotification(ev.organizer_id, 'event_approved', { event_id: ev.id, event_title: ev.title }))
      if (notified) toast.success('Événement publié')
      else toast('Événement publié, mais l’organisateur n’a pas pu être notifié.')
      fetchTabData('events'); fetchStats()
    } catch { toast.error('Erreur lors de l\'approbation') }
  }

  const handleRejectEvent = async (ev: Event, reason?: string) => {
    try {
      await supabase.from('events').update({ status: 'archived', rejection_reason: reason ?? null }).eq('id', ev.id).select('id').single().throwOnError()
      await logAction('reject_event', 'event', ev.id, { reason })
      toast.success('Événement rejeté')
      fetchTabData('events'); fetchStats()
    } catch { toast.error('Erreur lors du rejet') }
  }

  const handleCancelEvent = async (ev: Event) => {
    try {
      await supabase.from('events').update({ status: 'cancelled' }).eq('id', ev.id).select('id').single().throwOnError()
      await logAction('cancel_event', 'event', ev.id)
      toast.success('Événement annulé')
      fetchTabData('events')
    } catch { toast.error('Erreur') }
  }

  const handleFeatureEvent = async (ev: Event, featured: boolean) => {
    try {
      await featureEvent(ev.id, featured)
      await logAction('feature_event', 'event', ev.id, { featured })
      toast.success(featured ? 'Mis en avant !' : 'Retiré de la une')
      fetchTabData('events')
    } catch { toast.error('Erreur') }
  }

  // ── User actions ──────────────────────────────────────────────
  const handleChangeRole = async (u: Profile, role: UserRole) => {
    try {
      await supabase.from('profiles').update({ role }).eq('user_id', u.user_id).select('user_id').single().throwOnError()
      await logAction('change_role', 'user', u.user_id, { from: u.role, to: role })
      toast.success(`Rôle mis à jour → ${role}`)
      setSelectedUser(prev => prev ? { ...prev, role } : prev)
      fetchTabData('users')
    } catch { toast.error('Erreur') }
  }

  const handleBanUser = async (u: Profile) => {
    try {
      await supabase.from('profiles').update({ is_banned: true }).eq('user_id', u.user_id).select('user_id').single().throwOnError()
      await logAction('ban_user', 'user', u.user_id)
      const notified = await notifiedOk(createNotification(u.user_id, 'admin_warning', { reason: 'Votre compte a été suspendu par un administrateur.' }))
      if (notified) toast.success('Utilisateur banni')
      else toast('Utilisateur banni, mais la notification n’a pas pu être envoyée.')
      setBanConfirm(null)
      fetchTabData('users')
    } catch { toast.error('Erreur') }
  }

  const handleUnbanUser = async (u: Profile) => {
    try {
      await supabase.from('profiles').update({ is_banned: false }).eq('user_id', u.user_id).select('user_id').single().throwOnError()
      await logAction('unban_user', 'user', u.user_id)
      toast.success('Utilisateur débanni')
      setSelectedUser(prev => prev ? { ...prev, is_banned: false } : prev)
      fetchTabData('users')
    } catch { toast.error('Erreur') }
  }

  const handleSendWarning = async () => {
    if (!warnOpen || !warnMsg.trim()) return
    try {
      await createNotification(warnOpen.user_id, 'admin_warning', { reason: warnMsg })
      await logAction('warn_user', 'user', warnOpen.user_id, { message: warnMsg })
      toast.success('Avertissement envoyé')
      setWarnOpen(null); setWarnMsg('')
    } catch { toast.error('Erreur') }
  }

  // ── Organizer actions ─────────────────────────────────────────
  const handleVerifyOrg = async (u: Profile) => {
    try {
      await verifyOrganizer(u.user_id)
      await logAction('verify_organizer', 'organizer', u.user_id)
      toast.success('Organisateur vérifié !')
      fetchTabData('organizers'); fetchStats()
    } catch { toast.error('Erreur') }
  }

  const handleRejectOrg = async () => {
    if (!rejectOrgOpen) return
    try {
      await supabase.from('organizer_profiles').update({ verification_status: 'rejected' }).eq('user_id', rejectOrgOpen.user_id).select('user_id').single().throwOnError()
      await supabase.from('profiles').update({ role: 'user' }).eq('user_id', rejectOrgOpen.user_id).select('user_id').single().throwOnError()
      const notified = await notifiedOk(createNotification(rejectOrgOpen.user_id, 'organizer_access_reviewed', { organizer_access: true, reason: rejectReason }))
      if (!notified) toast('La personne n’a pas pu être notifiée.')
      await logAction('reject_organizer', 'organizer', rejectOrgOpen.user_id, { reason: rejectReason })
      toast.success('Demande refusée')
      setRejectOrgOpen(null); setRejectReason('')
      fetchTabData('organizers')
    } catch { toast.error('Erreur') }
  }

  // ── Reports ───────────────────────────────────────────────────
  const handleDismissReport = async (reportId: string) => {
    try {
      await supabase.from('reports').update({ status: 'dismissed', reviewed_by: user!.id }).eq('id', reportId).select('id').single().throwOnError()
      toast.success('Signalement classé')
      fetchTabData('reports'); fetchStats()
    } catch { toast.error('Erreur') }
  }

  const handleResolveReport = async (reportId: string) => {
    try {
      await supabase.from('reports').update({ status: 'resolved', reviewed_by: user!.id }).eq('id', reportId).select('id').single().throwOnError()
      toast.success('Signalement résolu')
      fetchTabData('reports'); fetchStats()
    } catch { toast.error('Erreur') }
  }

  // ── Invite user ───────────────────────────────────────────────
  const handleInviteUser = async () => {
    if (!inviteEmail.trim() || !inviteName.trim()) return
    setInviteLoading(true)
    try {
      // Record the invitation intent — actual auth creation requires a server-side admin endpoint
      await supabase.from('admin_actions').insert({
        admin_id: user!.id,
        action_type: 'invite_user',
        target_type: 'user',
        target_id: inviteEmail,
        metadata: { email: inviteEmail, full_name: inviteName, role: inviteRole },
      }).throwOnError()
      toast.success(`Invitation enregistrée pour ${inviteEmail}. Connectez le backend pour envoyer l'email.`)
      setInviteOpen(false)
      setInviteEmail(''); setInviteName(''); setInviteRole('user')
    } catch { toast.error('Erreur') } finally { setInviteLoading(false) }
  }

  // ── Settings update ───────────────────────────────────────────
  const handleUpdateSetting = async (key: string, value: string) => {
    try {
      await supabase.from('platform_settings').update({ value }).eq('key', key).select('key').single().throwOnError()
      toast.success('Paramètre mis à jour')
      fetchTabData('settings')
    } catch { toast.error('Erreur') }
  }

  if (!user || !isAdmin) return null

  // ── Derived lists ─────────────────────────────────────────────
  const filteredEvents = events
    .filter(e => eventFilter === 'all' || e.status === eventFilter)
    .filter(e => !searchQuery || e.title.toLowerCase().includes(searchQuery.toLowerCase()))

  const filteredUsers = users.filter(u =>
    !searchQuery ||
    u.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.username?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const tabs: { key: Tab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { key: 'overview',    label: 'Vue d\'ensemble', icon: <BarChart2 className="w-4 h-4" /> },
    { key: 'events',      label: 'Événements',      icon: <Calendar className="w-4 h-4" />, badge: stats.pendingEvents || undefined },
    { key: 'users',       label: 'Utilisateurs',    icon: <Users className="w-4 h-4" /> },
    { key: 'reports',     label: 'Signalements',    icon: <Flag className="w-4 h-4" />,    badge: stats.openReports || undefined },
    { key: 'organizers',  label: 'Organisateurs',   icon: <Shield className="w-4 h-4" />, badge: pendingOrgs.length || undefined },
    { key: 'logs',        label: 'Activité',         icon: <Activity className="w-4 h-4" /> },
    { key: 'settings',    label: 'Paramètres',       icon: <Settings className="w-4 h-4" /> },
    { key: 'monitoring', label: 'Suivi technique', icon: <Activity className="w-4 h-4" /> },
  ]

  const statCards = [
    { label: 'Utilisateurs',  value: stats.totalUsers,        icon: <Users className="w-5 h-5" />,    color: '#3b82f6' },
    { label: 'Événements',    value: stats.totalEvents,       icon: <Calendar className="w-5 h-5" />, color: 'var(--brand)' },
    { label: 'En attente',    value: stats.pendingEvents,     icon: <Clock className="w-5 h-5" />,    color: '#f59e0b' },
    { label: 'Signalements',  value: stats.openReports,       icon: <Flag className="w-5 h-5" />,     color: '#ef4444' },
    { label: 'Vérifiés',      value: stats.verifiedOrganizers, icon: <Star className="w-5 h-5" />,   color: '#8b5cf6' },
  ]

  return (
    <div className="page-shell py-6 pb-24 md:pb-8">

      {/* ── Header ─────────────────────────────────────────────── */}
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[var(--ink-500)]">Administration</p>
          <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-none text-[var(--ink-950)]">
            Centre de contrôle
          </h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => { fetchStats(); fetchTabData(activeTab) }}>
            <RefreshCw className="w-4 h-4" />
          </Button>
          <Button size="sm" onClick={() => setInviteOpen(true)}>
            <UserPlus className="w-4 h-4" />
            <span className="hidden sm:inline">Inviter</span>
          </Button>
        </div>
      </div>

      {/* ── Stats ──────────────────────────────────────────────── */}
      {activeTab === 'monitoring' && <RuntimeErrors />}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
        {statCards.map((s, i) => (
          <div key={i} className="surface-card rounded-[22px] p-4">
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-[12px]" style={{ background: `${s.color}18`, color: s.color }}>
              {s.icon}
            </div>
            <p className="font-display text-[1.8rem] leading-none text-[var(--ink-950)]">{s.value}</p>
            <p className="mt-1 text-xs text-[var(--ink-500)]">{s.label}</p>
          </div>
        ))}
      </div>

      {/* ── Tab bar ────────────────────────────────────────────── */}
      <div className="surface-panel mb-6 flex gap-1 overflow-x-auto rounded-2xl p-1 no-scrollbar">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => handleTabChange(tab.key)}
            className={`relative flex flex-shrink-0 items-center gap-1.5 rounded-[14px] px-3 py-2 text-xs font-semibold transition-colors sm:text-sm ${
              activeTab === tab.key
                ? 'bg-white text-[var(--brand-dark)] shadow-[0_4px_12px_rgba(69,49,27,0.08)]'
                : 'text-[var(--ink-500)] hover:text-[var(--ink-800)]'
            }`}
          >
            {tab.icon}
            <span className="hidden sm:inline">{tab.label}</span>
            {tab.badge ? (
              <span className="flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[#ef4444] px-1 text-[10px] font-bold text-white">
                {tab.badge}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {/* ══════════════════════════════════════════════════════════
          OVERVIEW
      ══════════════════════════════════════════════════════════ */}
      {activeTab === 'overview' && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Recent events */}
          <div className="surface-card rounded-[24px] p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-[1.2rem] text-[var(--ink-950)]">Derniers événements</h3>
              <button onClick={() => handleTabChange('events')} className="flex items-center gap-1 text-xs font-semibold text-[var(--brand-dark)]">
                Voir tout <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
            <div className="space-y-2">
              {events.slice(0, 7).map(ev => (
                <div key={ev.id} className="flex items-center gap-3 rounded-[14px] p-2 hover:bg-[var(--bg-muted)] transition-colors">
                  <div className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[rgba(216,109,56,0.1)] text-sm">
                    <CategoryIcon slug={ev.category?.slug} className="h-4 w-4 text-[var(--brand-dark)]" />
                  </div>
                  <p className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--ink-950)]">{ev.title}</p>
                  <span className={`flex-shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${getEventStatusColor(ev.status)}`}>
                    {ev.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Platform health */}
          <div className="surface-card rounded-[24px] p-5">
            <h3 className="font-display text-[1.2rem] text-[var(--ink-950)] mb-4">Santé de la plateforme</h3>
            <div className="space-y-3">
              {[
                { label: 'Signalements ouverts', value: stats.openReports,       warn: stats.openReports > 0,  icon: <Flag className="w-4 h-4" /> },
                { label: 'Événements en attente', value: stats.pendingEvents,    warn: stats.pendingEvents > 5, icon: <Clock className="w-4 h-4" /> },
                { label: 'Organisateurs vérifiés', value: stats.verifiedOrganizers, warn: false,               icon: <Shield className="w-4 h-4" /> },
                { label: 'Organisateurs en attente', value: pendingOrgs.length,  warn: pendingOrgs.length > 0, icon: <AlertTriangle className="w-4 h-4" /> },
                { label: 'Total utilisateurs',     value: stats.totalUsers,      warn: false,                  icon: <Users className="w-4 h-4" /> },
              ].map((row, i) => (
                <div key={i} className="flex items-center gap-3 rounded-[14px] p-2 hover:bg-[var(--bg-muted)] transition-colors">
                  <div className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-[10px] ${
                    row.warn ? 'bg-[rgba(239,68,68,0.1)] text-[#ef4444]' : 'bg-[var(--bg-muted)] text-[var(--ink-500)]'
                  }`}>
                    {row.icon}
                  </div>
                  <span className="flex-1 text-sm text-[var(--ink-700)]">{row.label}</span>
                  <span className={`font-display text-[1.1rem] leading-none ${row.warn ? 'text-[#ef4444]' : 'text-[var(--ink-950)]'}`}>
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Quick actions */}
          <div className="surface-card rounded-[24px] p-5 lg:col-span-2">
            <h3 className="font-display text-[1.2rem] text-[var(--ink-950)] mb-4">Actions rapides</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Événements en attente',    onClick: () => { handleTabChange('events'); setEventFilter('pending_approval') }, icon: Hourglass },
                { label: 'Signalements ouverts',      onClick: () => handleTabChange('reports'),   icon: Flag },
                { label: 'Organisateurs à vérifier', onClick: () => handleTabChange('organizers'), icon: ShieldCheck },
                { label: 'Inviter un utilisateur',   onClick: () => setInviteOpen(true),           icon: Mail },
              ].map((a, i) => (
                <button
                  key={i}
                  onClick={a.onClick}
                  className="flex flex-col items-start gap-3 rounded-[18px] bg-[var(--bg-muted)] p-4 text-left transition-[background-color,transform] hover:bg-[var(--line)] active:scale-[0.98]"
                >
                  <a.icon className="h-5 w-5 text-[var(--ink-700)]" strokeWidth={1.5} aria-hidden="true" />
                  <span className="text-xs font-semibold text-[var(--ink-800)]">{a.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          EVENTS
      ══════════════════════════════════════════════════════════ */}
      {activeTab === 'events' && (
        <div className="space-y-4">
          {/* Search + filter */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-1 items-center gap-3 rounded-[18px] border border-[var(--line)] bg-white/90 px-4 py-2.5">
              <Search className="h-4 w-4 flex-shrink-0 text-[var(--ink-500)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Rechercher un événement…"
                className="w-full bg-transparent text-sm text-[var(--ink-950)] placeholder:text-[var(--ink-500)] focus:outline-none"
              />
            </div>
            <div className="flex gap-1 overflow-x-auto no-scrollbar">
              {(['all','pending_approval','published','archived','draft'] as EventFilter[]).map(f => (
                <button
                  key={f}
                  onClick={() => setEventFilter(f)}
                  className={`flex-shrink-0 rounded-[12px] px-3 py-1.5 text-xs font-semibold transition-colors ${
                    eventFilter === f
                      ? 'bg-[var(--brand)] text-white'
                      : 'bg-[var(--bg-muted)] text-[var(--ink-700)] hover:bg-[var(--line)]'
                  }`}
                >
                  {f === 'all' ? 'Tous' : f === 'pending_approval' ? 'En attente' : f === 'published' ? 'Publiés' : f === 'archived' ? 'Archivés' : 'Brouillons'}
                </button>
              ))}
            </div>
          </div>

          <p className="text-xs text-[var(--ink-500)]">{filteredEvents.length} événement{filteredEvents.length !== 1 ? 's' : ''}</p>

          <div className="space-y-2">
            {filteredEvents.map(ev => {
              const org = ev as unknown as { organizer?: { full_name: string; is_verified?: boolean } }
              return (
                <div key={ev.id} className="surface-card rounded-[20px] p-4">
                  <div className="flex items-start gap-3">
                    {/* Icon */}
                    <div className="hidden h-10 w-10 flex-shrink-0 items-center justify-center rounded-[12px] bg-[rgba(216,109,56,0.1)] text-lg sm:flex">
                      <CategoryIcon slug={ev.category?.slug} className="h-5 w-5 text-[var(--brand-dark)]" />
                    </div>
                    {/* Info */}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${getEventStatusColor(ev.status)}`}>
                          {ev.status}
                        </span>
                        {ev.is_featured && <Badge variant="purple" size="sm">À la une</Badge>}
                        {ev.is_sponsored && <Badge variant="info" size="sm">Sponsorisé</Badge>}
                      </div>
                      <h3 className="font-semibold text-[var(--ink-950)] leading-tight">{ev.title}</h3>
                      <p className="mt-0.5 text-xs text-[var(--ink-500)]">
                        {org.organizer?.full_name}
                        {' · '}{formatDate(ev.start_date, locale, 'dd/MM/yyyy')}
                        {ev.wilaya?.name_fr ? ` · ${ev.wilaya.name_fr}` : ''}
                      </p>
                    </div>
                    {/* Actions */}
                    <div className="flex flex-shrink-0 flex-wrap justify-end gap-1">
                      <Button size="sm" variant="outline" onClick={() => setPreviewEvent(ev)}>
                        <Eye className="w-3 h-3" />
                      </Button>
                      <a href={`/events/${ev.id}`} target="_blank" rel="noopener noreferrer">
                        <Button size="sm" variant="outline"><ExternalLink className="w-3 h-3" /></Button>
                      </a>
                      {ev.status === 'pending_approval' && (
                        <>
                          <Button size="sm" variant="success" onClick={() => handleApproveEvent(ev)}>
                            <CheckCircle className="w-3 h-3" /> Pub.
                          </Button>
                          <Button size="sm" variant="danger" onClick={() => handleRejectEvent(ev)}>
                            <XCircle className="w-3 h-3" />
                          </Button>
                        </>
                      )}
                      {ev.status === 'published' && (
                        <Button size="sm" variant="danger" onClick={() => handleCancelEvent(ev)}>
                          <Ban className="w-3 h-3" />
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant={ev.is_featured ? 'secondary' : 'ghost'}
                        onClick={() => handleFeatureEvent(ev, !ev.is_featured)}
                        title={ev.is_featured ? 'Retirer de la une' : 'Mettre en avant'}
                      >
                        <Star className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              )
            })}
            {filteredEvents.length === 0 && !loading && (
              <EmptyState icon="📅" title="Aucun événement" description="Modifiez votre filtre ou votre recherche." />
            )}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          USERS
      ══════════════════════════════════════════════════════════ */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex flex-1 items-center gap-3 rounded-[18px] border border-[var(--line)] bg-white/90 px-4 py-2.5">
              <Search className="h-4 w-4 flex-shrink-0 text-[var(--ink-500)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Nom, email ou @username…"
                className="w-full bg-transparent text-sm text-[var(--ink-950)] placeholder:text-[var(--ink-500)] focus:outline-none"
              />
            </div>
            <Button size="sm" onClick={() => setInviteOpen(true)}>
              <UserPlus className="w-4 h-4" /><span className="hidden sm:inline">Inviter</span>
            </Button>
          </div>

          <p className="text-xs text-[var(--ink-500)]">{filteredUsers.length} utilisateur{filteredUsers.length !== 1 ? 's' : ''}</p>

          <div className="space-y-2">
            {filteredUsers.map(u => (
              <div key={u.id} className="surface-card rounded-[20px] p-4 flex items-center gap-3">
                {/* Avatar */}
                <div className="flex-shrink-0">
                  {u.avatar_url
                    ? <Image src={u.avatar_url} width={40} height={40} className="h-10 w-10 rounded-[12px] object-cover" alt="" />
                    : <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[rgba(216,109,56,0.12)] text-sm font-bold text-[var(--brand-dark)]">
                        {u.full_name?.[0] ?? '?'}
                      </div>
                  }
                </div>
                {/* Info */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-semibold text-[var(--ink-950)]">{u.full_name}</p>
                    {u.is_verified && <CheckCircle className="h-3 w-3 flex-shrink-0 text-[#16a34a]" />}
                    {u.is_banned && <Badge variant="danger" size="sm">Banni</Badge>}
                  </div>
                  <p className="truncate text-xs text-[var(--ink-500)]">
                    {u.email} · @{u.username} · <span className={ROLES.find(r => r.value === u.role)?.color ?? ''}>{u.role}</span>
                  </p>
                </div>
                {/* Role selector */}
                <select
                  value={u.role}
                  onChange={e => handleChangeRole(u, e.target.value as UserRole)}
                  className="hidden rounded-[10px] border border-[var(--line)] bg-white/90 px-2 py-1 text-xs font-medium text-[var(--ink-700)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30 sm:block"
                >
                  {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
                {/* Actions */}
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setSelectedUser(u)} title="Détail">
                    <Eye className="w-3.5 h-3.5" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setWarnOpen(u)} title="Avertir">
                    <Bell className="w-3.5 h-3.5" />
                  </Button>
                  {u.role !== 'admin' && (
                    u.is_banned
                      ? <Button size="sm" variant="ghost" onClick={() => handleUnbanUser(u)} title="Débannir">
                          <ToggleRight className="w-3.5 h-3.5 text-[#16a34a]" />
                        </Button>
                      : <Button size="sm" variant="ghost" onClick={() => setBanConfirm(u)} title="Bannir">
                          <Ban className="w-3.5 h-3.5 text-[#ef4444]" />
                        </Button>
                  )}
                </div>
              </div>
            ))}
            {filteredUsers.length === 0 && !loading && (
              <EmptyState icon="👤" title="Aucun utilisateur trouvé" />
            )}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          REPORTS
      ══════════════════════════════════════════════════════════ */}
      {activeTab === 'reports' && (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <EmptyState icon="✅" title="Aucun signalement en attente" description="Tout est en ordre !" />
          ) : reports.map(report => (
            <div key={report.id} className="surface-card rounded-[20px] p-4 border border-[rgba(239,68,68,0.12)]">
              <div className="flex items-start gap-4">
                <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[12px] bg-[rgba(239,68,68,0.1)]">
                  <Flag className="w-4 h-4 text-[#ef4444]" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-[var(--ink-950)]">{report.reason}</p>
                  {report.description && <p className="mt-1 text-sm text-[var(--ink-700)] leading-relaxed">{report.description}</p>}
                  <div className="mt-2 flex flex-wrap gap-2 text-xs text-[var(--ink-500)]">
                    {report.event_id && (
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        Événement · <a href={`/events/${report.event_id}`} target="_blank" rel="noopener noreferrer" className="text-[var(--brand-dark)] underline">{report.event_id.slice(0, 8)}…</a>
                      </span>
                    )}
                    {report.user_id && <span className="flex items-center gap-1"><Hash className="w-3 h-3" /> User {report.user_id.slice(0, 8)}…</span>}
                    <span>{formatDate(report.created_at, locale, 'dd/MM/yyyy HH:mm')}</span>
                  </div>
                </div>
                <div className="flex flex-shrink-0 flex-col gap-2">
                  <Button size="sm" variant="success" onClick={() => handleResolveReport(report.id)}>
                    <CheckCircle className="w-3 h-3" /> Résolu
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleDismissReport(report.id)}>
                    Ignorer
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          ORGANIZERS
      ══════════════════════════════════════════════════════════ */}
      {activeTab === 'organizers' && (
        <div className="space-y-6">
          <OrganizerAccessRequests />
          {/* Pending verification */}
          <div>
            <h3 className="font-display text-[1.2rem] text-[var(--ink-950)] mb-3">
              En attente de vérification
              {pendingOrgs.length > 0 && (
                <span className="ml-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#ef4444] text-[10px] font-bold text-white">{pendingOrgs.length}</span>
              )}
            </h3>
            {pendingOrgs.length === 0
              ? <EmptyState icon="✅" title="Aucun organisateur en attente" />
              : <div className="space-y-2">
                  {pendingOrgs.map(org => (
                    <div key={org.id} className="surface-card rounded-[20px] p-4 flex items-center gap-3">
                      <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-[12px] bg-[rgba(139,92,246,0.1)] text-sm font-bold text-[#7c3aed]">
                        {org.full_name?.[0] ?? '?'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-[var(--ink-950)] truncate">{org.full_name}</p>
                        <p className="text-xs text-[var(--ink-500)] truncate">{org.email} · {formatDate(org.created_at, locale, 'dd/MM/yyyy')}</p>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant="success" onClick={() => handleVerifyOrg(org)}>
                          <CheckCircle className="w-3.5 h-3.5" /> Vérifier
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => { setRejectOrgOpen(org); setRejectReason('') }}>
                          <XCircle className="w-3.5 h-3.5" /> Refuser
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
            }
          </div>

          {/* All organizers */}
          <div>
            <h3 className="font-display text-[1.2rem] text-[var(--ink-950)] mb-3">Tous les organisateurs</h3>
            <div className="space-y-2">
              {allOrgs.map(org => (
                <div key={org.id} className="surface-card rounded-[20px] p-4 flex items-center gap-3">
                  {org.avatar_url
                    ? <Image src={org.avatar_url} width={40} height={40} className="h-10 w-10 flex-shrink-0 rounded-[12px] object-cover" alt="" />
                    : <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-[12px] bg-[rgba(216,109,56,0.1)] text-sm font-bold text-[var(--brand-dark)]">
                        {org.full_name?.[0] ?? '?'}
                      </div>
                  }
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-semibold text-[var(--ink-950)]">{org.full_name}</p>
                      {org.is_verified && <CheckCircle className="h-3.5 w-3.5 flex-shrink-0 text-[#16a34a]" />}
                    </div>
                    <p className="truncate text-xs text-[var(--ink-500)]">{org.email}</p>
                  </div>
                  <Badge variant={org.is_verified ? 'success' : 'warning'} size="sm">
                    {org.is_verified ? 'Vérifié' : 'Non vérifié'}
                  </Badge>
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => setWarnOpen(org)} title="Avertir">
                      <Bell className="w-3.5 h-3.5" />
                    </Button>
                    {org.is_banned
                      ? <Button size="sm" variant="ghost" onClick={() => handleUnbanUser(org)}><ToggleRight className="w-3.5 h-3.5 text-[#16a34a]" /></Button>
                      : <Button size="sm" variant="ghost" onClick={() => setBanConfirm(org)}><Ban className="w-3.5 h-3.5 text-[#ef4444]" /></Button>
                    }
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          ACTIVITY LOGS
      ══════════════════════════════════════════════════════════ */}
      {activeTab === 'logs' && (
        <div className="space-y-2">
          <p className="text-xs text-[var(--ink-500)] mb-3">{logs.length} action{logs.length !== 1 ? 's' : ''} enregistrée{logs.length !== 1 ? 's' : ''}</p>
          {logs.length === 0
            ? <EmptyState icon="📋" title="Aucune action enregistrée" />
            : logs.map(log => (
                <div key={log.id} className="surface-card rounded-[18px] p-4 flex items-center gap-3">
                  <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-[10px] bg-[var(--bg-muted)]">
                    <Zap className="w-4 h-4 text-[var(--ink-500)]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[var(--ink-950)]">{log.action_type.replace(/_/g, ' ')}</p>
                    <p className="text-xs text-[var(--ink-500)]">
                      {log.target_type} · {String(log.target_id).slice(0, 12)}…
                    </p>
                  </div>
                  <span className="flex-shrink-0 text-xs text-[var(--ink-500)]">
                    {formatDate(log.created_at, locale, 'dd/MM HH:mm')}
                  </span>
                </div>
              ))
          }
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          SETTINGS
      ══════════════════════════════════════════════════════════ */}
      {activeTab === 'settings' && (
        <div className="space-y-4">
          <p className="text-sm text-[var(--ink-700)]">Configurez les paramètres globaux de la plateforme.</p>
          {settings.length === 0
            ? <EmptyState icon="⚙️" title="Aucun paramètre trouvé" description="Ajoutez des lignes dans la table platform_settings." />
            : settings.map(s => (
                <div key={s.key} className="surface-card rounded-[20px] p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <p className="font-mono text-sm font-semibold text-[var(--ink-950)]">{s.key}</p>
                      {s.description && <p className="mt-0.5 text-xs text-[var(--ink-500)]">{s.description}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        defaultValue={s.value}
                        onBlur={e => { if (e.target.value !== s.value) handleUpdateSetting(s.key, e.target.value) }}
                        className="w-36 rounded-[10px] border border-[var(--line)] bg-white/90 px-3 py-1.5 text-sm text-[var(--ink-950)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30"
                      />
                    </div>
                  </div>
                </div>
              ))
          }
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          MODALS
      ══════════════════════════════════════════════════════════ */}

      {/* ── Invite User ──────────────────────────────────────── */}
      <Modal isOpen={inviteOpen} onClose={() => setInviteOpen(false)} title="Inviter un utilisateur" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-[var(--ink-700)]">
            Un lien d&apos;invitation sera enregistré. L&apos;envoi d&apos;email nécessite l&apos;API admin côté serveur.
          </p>
          <Input label="Email" type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="contact@exemple.dz" />
          <Input label="Nom complet" value={inviteName} onChange={e => setInviteName(e.target.value)} placeholder="Amina Benali" />
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-[var(--ink-800)]">Rôle</label>
            <select
              value={inviteRole}
              onChange={e => setInviteRole(e.target.value as UserRole)}
              className="w-full rounded-[14px] border border-[var(--line)] bg-white/90 px-4 py-2.5 text-sm text-[var(--ink-950)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30"
            >
              {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </div>
          <Button fullWidth onClick={handleInviteUser} loading={inviteLoading} disabled={!inviteEmail.trim() || !inviteName.trim()}>
            <Mail className="w-4 h-4" /> Enregistrer l&apos;invitation
          </Button>
        </div>
      </Modal>

      {/* ── Send Warning ─────────────────────────────────────── */}
      <Modal isOpen={!!warnOpen} onClose={() => setWarnOpen(null)} title="Envoyer un avertissement" size="sm">
        {warnOpen && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--ink-700)]">
              Une notification sera envoyée à <strong>{warnOpen.full_name}</strong>.
            </p>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-[var(--ink-800)]">Message</label>
              <textarea
                value={warnMsg}
                onChange={e => setWarnMsg(e.target.value)}
                rows={4}
                placeholder="Votre comportement ne respecte pas les règles de la plateforme…"
                className="w-full resize-none rounded-[14px] border border-[var(--line)] bg-white/90 px-4 py-3 text-sm text-[var(--ink-950)] placeholder:text-[var(--ink-500)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30"
              />
            </div>
            <div className="flex gap-3">
              <Button variant="ghost" onClick={() => setWarnOpen(null)} fullWidth>Annuler</Button>
              <Button onClick={handleSendWarning} disabled={!warnMsg.trim()} fullWidth>
                <Bell className="w-4 h-4" /> Envoyer
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ── Ban Confirm ──────────────────────────────────────── */}
      <ConfirmModal
        isOpen={!!banConfirm}
        onClose={() => setBanConfirm(null)}
        onConfirm={() => banConfirm && handleBanUser(banConfirm)}
        title="Bannir cet utilisateur ?"
        message={`${banConfirm?.full_name ?? ''} sera banni de la plateforme et recevra une notification.`}
        confirmLabel="Bannir"
        danger
      />

      {/* ── Reject Organizer ─────────────────────────────────── */}
      <Modal isOpen={!!rejectOrgOpen} onClose={() => setRejectOrgOpen(null)} title="Refuser la demande" size="sm">
        {rejectOrgOpen && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--ink-700)]">Motif du refus envoyé à <strong>{rejectOrgOpen.full_name}</strong> :</p>
            <textarea
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              rows={3}
              placeholder="Documents insuffisants, profil incomplet…"
              className="w-full resize-none rounded-[14px] border border-[var(--line)] bg-white/90 px-4 py-3 text-sm text-[var(--ink-950)] placeholder:text-[var(--ink-500)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/30"
            />
            <div className="flex gap-3">
              <Button variant="ghost" fullWidth onClick={() => setRejectOrgOpen(null)}>Annuler</Button>
              <Button variant="danger" fullWidth onClick={handleRejectOrg}>
                <XCircle className="w-4 h-4" /> Refuser
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ── User Detail ──────────────────────────────────────── */}
      <Modal isOpen={!!selectedUser} onClose={() => setSelectedUser(null)} title="Profil utilisateur" size="md">
        {selectedUser && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              {selectedUser.avatar_url
                ? <Image src={selectedUser.avatar_url} width={64} height={64} className="h-16 w-16 rounded-[18px] object-cover" alt="" />
                : <div className="flex h-16 w-16 items-center justify-center rounded-[18px] bg-[rgba(216,109,56,0.12)] text-2xl font-bold text-[var(--brand-dark)]">
                    {selectedUser.full_name?.[0] ?? '?'}
                  </div>
              }
              <div>
                <h3 className="font-display text-[1.4rem] text-[var(--ink-950)]">{selectedUser.full_name}</h3>
                <p className="text-sm text-[var(--ink-500)]">@{selectedUser.username}</p>
                <div className="mt-1 flex gap-1.5">
                  {selectedUser.is_verified && <VerifiedBadge />}
                  {selectedUser.is_banned && <Badge variant="danger" size="sm">Banni</Badge>}
                  <Badge variant="default" size="sm">{selectedUser.role}</Badge>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-sm">
              {[
                { label: 'Email',     value: selectedUser.email },
                { label: 'Téléphone', value: selectedUser.phone ?? '—' },
                { label: 'Wilaya',    value: selectedUser.wilaya_id != null ? WILAYAS.find(w => w.id === selectedUser.wilaya_id)?.name_fr ?? '—' : '—' },
                { label: 'Inscrit',   value: formatDate(selectedUser.created_at, locale, 'dd/MM/yyyy') },
              ].map(f => (
                <div key={f.label} className="rounded-[12px] bg-[var(--bg-muted)] p-3">
                  <p className="text-xs text-[var(--ink-500)] mb-0.5">{f.label}</p>
                  <p className="font-medium text-[var(--ink-950)] truncate">{f.value}</p>
                </div>
              ))}
            </div>

            {/* Role change */}
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-[var(--ink-800)]">Changer le rôle</label>
              <div className="grid grid-cols-2 gap-2">
                {ROLES.map(r => (
                  <button
                    key={r.value}
                    onClick={() => handleChangeRole(selectedUser, r.value)}
                    className={`rounded-[12px] border px-3 py-2 text-sm font-medium transition-colors ${
                      selectedUser.role === r.value
                        ? 'border-[var(--brand)] bg-[rgba(216,109,56,0.08)] text-[var(--brand-dark)]'
                        : 'border-[var(--line)] text-[var(--ink-700)] hover:bg-[var(--bg-muted)]'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-[var(--line)]">
              <Button variant="ghost" size="sm" onClick={() => setWarnOpen(selectedUser)}>
                <Bell className="w-4 h-4" /> Avertir
              </Button>
              {selectedUser.role !== 'admin' && (
                selectedUser.is_banned
                  ? <Button variant="outline" size="sm" onClick={() => handleUnbanUser(selectedUser)}>
                      <ToggleRight className="w-4 h-4 text-[#16a34a]" /> Débannir
                    </Button>
                  : <Button variant="danger" size="sm" onClick={() => { setBanConfirm(selectedUser); setSelectedUser(null) }}>
                      <Ban className="w-4 h-4" /> Bannir
                    </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* ── Event Preview ─────────────────────────────────────── */}
      {previewEvent && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setPreviewEvent(null)}
        >
          <div className="absolute inset-0 bg-[var(--ink-950)]/40 backdrop-blur-md" />
          <div
            className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto surface-card rounded-t-[28px] sm:rounded-[28px] animate-scale-in"
            onClick={e => e.stopPropagation()}
          >
            {/* Cover */}
            {(() => {
              const cover = previewEvent.images?.find(i => i.is_cover) ?? previewEvent.images?.[0]
              return cover
                ? <div className="relative h-52 w-full overflow-hidden rounded-t-[28px] bg-[var(--bg-muted)]">
                    <Image src={cover.url} alt={previewEvent.title} fill sizes="(max-width: 768px) 100vw, 640px" className="object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                  </div>
                : <div className="flex h-32 items-center justify-center rounded-t-[28px] bg-[linear-gradient(135deg,rgba(216,109,56,0.12),rgba(234,146,88,0.18))] text-5xl">
                    <CategoryIcon slug={previewEvent.category?.slug} className="h-5 w-5 text-[var(--brand-dark)]" />
                  </div>
            })()}

            <div className="p-6 space-y-4">
              {/* Title row */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${getEventStatusColor(previewEvent.status)}`}>
                      {previewEvent.status}
                    </span>
                    {previewEvent.is_featured && <span className="rounded-full bg-[rgba(139,92,246,0.1)] px-2 py-0.5 text-[10px] font-semibold text-[#7c3aed]">À la une</span>}
                    {previewEvent.category && <span className="rounded-full bg-[rgba(216,109,56,0.1)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-dark)]">{previewEvent.category.name_fr}</span>}
                  </div>
                  <h2 className="font-display text-[1.5rem] leading-tight text-[var(--ink-950)]">{previewEvent.title}</h2>
                </div>
                <a href={`/events/${previewEvent.id}`} target="_blank" rel="noopener noreferrer">
                  <Button size="sm" variant="outline"><ExternalLink className="w-3.5 h-3.5" /></Button>
                </a>
              </div>

              {/* Meta */}
              <div className="grid grid-cols-2 gap-2 text-sm text-[var(--ink-700)]">
                <span className="flex items-center gap-2"><Clock className="w-4 h-4 text-[var(--brand)]" />{formatDate(previewEvent.start_date, locale, 'dd MMM yyyy · HH:mm')}</span>
                <span className="flex items-center gap-2"><MapPin className="w-4 h-4 text-[var(--brand)]" />
                  {previewEvent.is_online ? 'En ligne' : previewEvent.wilaya?.name_fr ?? 'N/A'}
                </span>
                <span className="flex items-center gap-2"><Tag className="w-4 h-4 text-[var(--brand)]" />
                  {previewEvent.pricing_type === 'free' ? 'Gratuit' : formatPrice(previewEvent.price, 'DZD', locale)}
                </span>
                <span className="flex items-center gap-2"><Users className="w-4 h-4 text-[var(--brand)]" />
                  {previewEvent.max_participants != null ? `Max ${previewEvent.max_participants}` : 'Illimité'}
                </span>
              </div>

              {/* Organizer */}
              {previewEvent.organizer && (
                <div className="flex items-center gap-3 rounded-[16px] bg-[var(--bg-muted)] p-3">
                  {previewEvent.organizer.avatar_url
                    ? <Image src={previewEvent.organizer.avatar_url} width={36} height={36} className="h-9 w-9 rounded-[10px] object-cover" alt="" />
                    : <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[rgba(216,109,56,0.12)] font-bold text-[var(--brand-dark)]">
                        {previewEvent.organizer.full_name?.[0] ?? '?'}
                      </div>
                  }
                  <div>
                    <p className="text-sm font-semibold text-[var(--ink-950)]">{previewEvent.organizer.full_name}</p>
                    <p className="text-xs text-[var(--ink-500)]">Organisateur</p>
                  </div>
                </div>
              )}

              {previewEvent.description && (
                <div>
                  <h4 className="mb-1 text-sm font-semibold text-[var(--ink-800)]">Description</h4>
                  <p className="text-sm leading-relaxed text-[var(--ink-700)] whitespace-pre-wrap line-clamp-5">{previewEvent.description}</p>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3 border-t border-[var(--line)] pt-4">
                {previewEvent.status === 'pending_approval' && (
                  <>
                    <Button variant="success" fullWidth onClick={() => { handleApproveEvent(previewEvent); setPreviewEvent(null) }}>
                      <CheckCircle className="w-4 h-4" /> Approuver
                    </Button>
                    <Button variant="danger" fullWidth onClick={() => { handleRejectEvent(previewEvent); setPreviewEvent(null) }}>
                      <XCircle className="w-4 h-4" /> Rejeter
                    </Button>
                  </>
                )}
                <Button
                  variant={previewEvent.is_featured ? 'secondary' : 'outline'}
                  onClick={() => { handleFeatureEvent(previewEvent, !previewEvent.is_featured); setPreviewEvent(null) }}
                >
                  <Star className="w-4 h-4" /> {previewEvent.is_featured ? 'Retirer' : 'Mettre en avant'}
                </Button>
                <Button variant="ghost" onClick={() => setPreviewEvent(null)}>Fermer</Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
