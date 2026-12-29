'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import toast from 'react-hot-toast'
import {
  Activity, CalendarDays, Flag, History, Inbox, RefreshCw, Search, Settings, ShieldCheck, Users,
} from 'lucide-react'
import { createSupabaseClient } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/Button'
import { VerifiedBadge } from '@/components/ui/Badge'
import { Modal, ConfirmModal } from '@/components/ui/Modal'
import { OrganizerAccessRequests } from '@/components/admin/OrganizerAccessRequests'
import { RuntimeErrors } from '@/components/admin/RuntimeErrors'
import { AdminQueue } from '@/components/admin/AdminQueue'
import { AdminEvents } from '@/components/admin/AdminEvents'
import { AdminReports, type ReportedMember } from '@/components/admin/AdminReports'
import { AdminActivity } from '@/components/admin/AdminActivity'
import { roleLabel, type AdminEventFilter, type AdminTab } from '@/lib/admin-labels'
import { formatDate } from '@/lib/utils'
import { WILAYAS } from '@/data/wilayas'
import { verifyOrganizer, createNotification, notifiedOk } from '@/services/events'
import type { Profile, UserRole } from '@/types'

const ROLES: UserRole[] = ['user', 'organizer', 'verified_organizer', 'admin']
const TAB_KEYS: AdminTab[] = ['queue', 'events', 'users', 'reports', 'organizers', 'logs', 'settings', 'monitoring']

function tabFromUrl(value: string | null): AdminTab {
  if (value === 'overview') return 'queue' // links written before 2026-12-29: 'overview' → 'queue'
  return TAB_KEYS.includes(value as AdminTab) ? value as AdminTab : 'queue'
}

function Empty({ title, description }: { title: string; description?: string }) {
  return (
    <div className="rounded-2xl border border-[var(--line)] bg-white px-6 py-10 text-center">
      <p className="font-display text-xl text-[var(--ink-950)]">{title}</p>
      {description && <p className="mt-2 text-sm text-[var(--ink-700)]">{description}</p>}
    </div>
  )
}

function Avatar({ person, size = 40 }: { person: Pick<Profile, 'avatar_url' | 'full_name'>; size?: number }) {
  return person.avatar_url
    ? <Image src={person.avatar_url} width={size} height={size} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
    : <span aria-hidden="true" style={{ width: size, height: size }} className="flex shrink-0 items-center justify-center rounded-full bg-[var(--bg-muted)] text-sm font-semibold text-[var(--ink-800)]">{person.full_name?.[0] ?? '?'}</span>
}

const fieldClass = 'rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-sm text-[var(--ink-950)] focus:border-[var(--brand)] focus:outline-none'

export default function AdminPage() {
  const { user, isAdmin, loading: authLoading } = useAuth()
  const router = useRouter()
  const [supabase] = useState(() => createSupabaseClient())

  const [activeTab, setActiveTab] = useState<AdminTab>('queue')
  const [eventsFilter, setEventsFilter] = useState<AdminEventFilter>('all')
  const [refreshKey, setRefreshKey] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')

  const [users, setUsers] = useState<Profile[]>([])
  const [pendingOrgs, setPendingOrgs] = useState<Profile[]>([])
  const [allOrgs, setAllOrgs] = useState<Profile[]>([])
  const [settings, setPlatSettings] = useState<{ key: string; value: string; description: string | null }[]>([])
  const [loading, setLoading] = useState(false)
  const [stats, setStats] = useState({ members: 0, upcoming: 0, pendingEvents: 0, openReports: 0, organizerRequests: 0 })

  const [selectedUser, setSelectedUser] = useState<Profile | null>(null)
  const [rejectOrgOpen, setRejectOrgOpen] = useState<Profile | null>(null)
  const [banConfirm, setBanConfirm] = useState<ReportedMember | null>(null)
  const [warnOpen, setWarnOpen] = useState<ReportedMember | null>(null)
  const [warnMsg, setWarnMsg] = useState('')
  const [rejectReason, setRejectReason] = useState('')

  const fetchStats = useCallback(async () => {
    const now = new Date().toISOString()
    const results = await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('events').select('id', { count: 'exact', head: true }).eq('status', 'published').gte('end_date', now),
      supabase.from('events').select('id', { count: 'exact', head: true }).eq('status', 'pending_approval'),
      supabase.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('organizer_access_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    ])
    if (results.some(result => result.error)) { toast.error('Impossible de charger les compteurs.'); return }
    const [members, upcoming, pendingEvents, openReports, organizerRequests] = results.map(result => result.count ?? 0)
    setStats({ members, upcoming, pendingEvents, openReports, organizerRequests })
  }, [supabase])

  const fetchTabData = useCallback(async (tab: AdminTab) => {
    if (tab !== 'users' && tab !== 'organizers' && tab !== 'settings') return
    setLoading(true)
    try {
      if (tab === 'users') {
        const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(100)
        if (error) throw error
        setUsers(data as Profile[] ?? [])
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

  useEffect(() => {
    if (authLoading) return
    if (!user) { router.push('/login'); return }
    if (!isAdmin) { router.push('/'); return }
    const requested = new URLSearchParams(window.location.search).get('tab')
    const initial = tabFromUrl(requested)
    // One-time sync from the URL after hydration (?tab= links from notifications).
    // A ?tab=events link is sent when an outing is submitted: open on what waits for review.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActiveTab(initial)
    if (requested === 'events') setEventsFilter('review')
    void fetchStats()
    void fetchTabData(initial)
  }, [user, isAdmin, authLoading, router, fetchStats, fetchTabData])

  const openTab = (tab: AdminTab) => {
    setActiveTab(tab)
    setSearchQuery('')
    window.history.replaceState(null, '', tab === 'queue' ? '/admin' : `/admin?tab=${tab}`)
    void fetchTabData(tab)
  }

  const refresh = () => { setRefreshKey(value => value + 1); void fetchStats(); void fetchTabData(activeTab) }

  const logAction = async (actionType: string, targetType: string, targetId: string, meta: Record<string, unknown> = {}) => {
    await supabase.from('admin_actions').insert({
      admin_id: user!.id, action_type: actionType, target_type: targetType, target_id: targetId, metadata: meta,
    })
  }

  // ── Members ───────────────────────────────────────────────────
  const handleChangeRole = async (u: Profile, role: UserRole) => {
    try {
      await supabase.from('profiles').update({ role }).eq('user_id', u.user_id).select('user_id').single().throwOnError()
      await logAction('change_role', 'user', u.user_id, { from: u.role, to: role })
      toast.success(`Rôle : ${roleLabel(role)}`)
      setSelectedUser(prev => prev ? { ...prev, role } : prev)
      void fetchTabData('users')
    } catch { toast.error('Le rôle n’a pas pu être changé.') }
  }

  const handleBanUser = async (u: ReportedMember) => {
    try {
      await supabase.from('profiles').update({ is_banned: true }).eq('user_id', u.user_id).select('user_id').single().throwOnError()
      await logAction('ban_user', 'user', u.user_id)
      const notified = await notifiedOk(createNotification(u.user_id, 'admin_warning', { reason: 'Votre compte a été suspendu par un administrateur.' }))
      if (notified) toast.success('Compte suspendu')
      else toast('Compte suspendu, mais la notification n’a pas pu être envoyée.')
      setBanConfirm(null)
      void fetchTabData(activeTab)
    } catch { toast.error('Le compte n’a pas pu être suspendu.') }
  }

  const handleUnbanUser = async (u: Profile) => {
    try {
      await supabase.from('profiles').update({ is_banned: false }).eq('user_id', u.user_id).select('user_id').single().throwOnError()
      await logAction('unban_user', 'user', u.user_id)
      toast.success('Compte réactivé')
      setSelectedUser(prev => prev ? { ...prev, is_banned: false } : prev)
      void fetchTabData(activeTab)
    } catch { toast.error('Le compte n’a pas pu être réactivé.') }
  }

  const handleSendWarning = async () => {
    if (!warnOpen || !warnMsg.trim()) return
    try {
      await createNotification(warnOpen.user_id, 'admin_warning', { reason: warnMsg.trim() })
      await logAction('warn_user', 'user', warnOpen.user_id, { message: warnMsg.trim() })
      toast.success('Avertissement envoyé')
      setWarnOpen(null); setWarnMsg('')
    } catch { toast.error('L’avertissement n’a pas pu être envoyé.') }
  }

  // ── Organizers ────────────────────────────────────────────────
  const handleVerifyOrg = async (u: Profile) => {
    try {
      await verifyOrganizer(u.user_id)
      await logAction('verify_organizer', 'organizer', u.user_id)
      toast.success('Organisateur vérifié')
      void fetchTabData('organizers')
    } catch { toast.error('La vérification a échoué.') }
  }

  const handleRejectOrg = async () => {
    if (!rejectOrgOpen || !rejectReason.trim()) return
    try {
      await supabase.from('organizer_profiles').update({ verification_status: 'rejected' }).eq('user_id', rejectOrgOpen.user_id).select('user_id').single().throwOnError()
      await supabase.from('profiles').update({ role: 'user' }).eq('user_id', rejectOrgOpen.user_id).select('user_id').single().throwOnError()
      const notified = await notifiedOk(createNotification(rejectOrgOpen.user_id, 'organizer_access_reviewed', { organizer_access: true, reason: rejectReason.trim() }))
      if (!notified) toast('La personne n’a pas pu être notifiée.')
      await logAction('reject_organizer', 'organizer', rejectOrgOpen.user_id, { reason: rejectReason.trim() })
      toast.success('Demande refusée')
      setRejectOrgOpen(null); setRejectReason('')
      void fetchTabData('organizers')
    } catch { toast.error('Le refus n’a pas pu être enregistré.') }
  }

  // ── Settings ──────────────────────────────────────────────────
  const handleUpdateSetting = async (key: string, value: string) => {
    try {
      await supabase.from('platform_settings').update({ value }).eq('key', key).select('key').single().throwOnError()
      toast.success('Paramètre enregistré')
      void fetchTabData('settings')
    } catch { toast.error('Le paramètre n’a pas pu être enregistré.') }
  }

  if (!user || !isAdmin) return null

  const filteredUsers = users.filter(u => {
    const q = searchQuery.trim().toLowerCase()
    return !q || u.full_name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q) || u.username?.toLowerCase().includes(q)
  })

  const tabs: { key: AdminTab; label: string; icon: typeof Inbox; count?: number }[] = [
    { key: 'queue', label: 'À traiter', icon: Inbox, count: stats.pendingEvents + stats.openReports + stats.organizerRequests },
    { key: 'events', label: 'Sorties', icon: CalendarDays },
    { key: 'users', label: 'Membres', icon: Users },
    { key: 'reports', label: 'Signalements', icon: Flag, count: stats.openReports },
    { key: 'organizers', label: 'Organisateurs', icon: ShieldCheck, count: stats.organizerRequests },
    { key: 'logs', label: 'Activité', icon: History },
    { key: 'settings', label: 'Paramètres', icon: Settings },
    { key: 'monitoring', label: 'Suivi technique', icon: Activity },
  ]

  const memberRow = (u: Profile, actions: React.ReactNode) => (
    <li key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
      <Avatar person={u} />
      <div className="min-w-0 flex-1 basis-48">
        <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-[var(--ink-950)]">
          {u.full_name || 'Sans nom'}{u.is_verified && <VerifiedBadge />}
          {u.is_banned && <span className="text-xs font-medium text-red-700">Suspendu</span>}
        </p>
        <p className="truncate text-xs text-[var(--ink-700)]">{[u.email, u.username && `@${u.username}`, roleLabel(u.role)].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="ms-auto flex flex-wrap items-center gap-1">{actions}</div>
    </li>
  )

  return (
    <div className="page-shell py-6 pb-24 md:pb-8">
      <header className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-[var(--ink-500)]">EventDZ</p>
          <h1 className="font-display text-[clamp(2rem,4vw,2.75rem)] leading-none text-[var(--ink-950)]">Administration</h1>
        </div>
        <Button variant="outline" size="sm" onClick={refresh}>
          <RefreshCw className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> Actualiser
        </Button>
      </header>

      <nav aria-label="Sections de l’administration" className="-mx-3 mb-6 overflow-x-auto border-b border-[var(--line)] px-3 no-scrollbar sm:mx-0 sm:px-0">
        <ul className="flex min-w-max gap-1">
          {tabs.map(tab => (
            <li key={tab.key}>
              <button type="button" onClick={() => openTab(tab.key)} aria-current={activeTab === tab.key ? 'page' : undefined}
                className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm transition-colors ${activeTab === tab.key
                  ? 'border-[var(--brand)] font-semibold text-[var(--ink-950)]'
                  : 'border-transparent text-[var(--ink-700)] hover:text-[var(--ink-950)]'}`}>
                <tab.icon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                {tab.label}
                {tab.count ? <span className="rounded-full bg-[var(--brand)] px-1.5 text-[11px] font-semibold leading-5 tabular-nums text-[var(--brand-ink)]">{tab.count}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div key={`${activeTab}-${refreshKey}`}>
        {activeTab === 'queue' && <AdminQueue counts={stats} onOpenTab={openTab} onChanged={fetchStats} />}

        {activeTab === 'events' && <AdminEvents initialFilter={eventsFilter} onChanged={fetchStats} />}

        {activeTab === 'users' && (
          <section className="space-y-4">
            <label className="flex items-center gap-3 rounded-xl border border-[var(--line)] bg-white px-4 py-2.5 focus-within:border-[var(--brand)]">
              <Search className="h-4 w-4 shrink-0 text-[var(--ink-500)]" aria-hidden="true" />
              <span className="sr-only">Rechercher un membre</span>
              <input type="search" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Nom, email ou @pseudo"
                className="w-full bg-transparent text-sm text-[var(--ink-950)] placeholder:text-[var(--ink-500)] focus:outline-none" />
            </label>
            <p className="text-xs tabular-nums text-[var(--ink-500)]">{filteredUsers.length} membre{filteredUsers.length > 1 ? 's' : ''}</p>
            {filteredUsers.length === 0 && !loading ? <Empty title="Aucun membre trouvé" /> : (
              <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
                {filteredUsers.map(u => memberRow(u, <>
                  <label className="sr-only" htmlFor={`role-${u.id}`}>Rôle de {u.full_name}</label>
                  <select id={`role-${u.id}`} value={u.role} onChange={e => handleChangeRole(u, e.target.value as UserRole)} className={`hidden sm:block ${fieldClass} py-1.5 text-xs`}>
                    {ROLES.map(role => <option key={role} value={role}>{roleLabel(role)}</option>)}
                  </select>
                  <Button size="sm" variant="ghost" onClick={() => setSelectedUser(u)}>Détail</Button>
                  <Button size="sm" variant="ghost" onClick={() => setWarnOpen(u)}>Avertir</Button>
                  {u.role !== 'admin' && (u.is_banned
                    ? <Button size="sm" variant="ghost" onClick={() => handleUnbanUser(u)}>Réactiver</Button>
                    : <Button size="sm" variant="ghost" onClick={() => setBanConfirm(u)}>Suspendre</Button>)}
                </>))}
              </ul>
            )}
          </section>
        )}

        {activeTab === 'reports' && <AdminReports onWarn={setWarnOpen} onBan={setBanConfirm} onChanged={fetchStats} />}

        {activeTab === 'organizers' && (
          <div className="space-y-8">
            <OrganizerAccessRequests />
            <section className="space-y-3">
              <h2 className="font-display text-xl text-[var(--ink-950)]">En attente de vérification <span className="text-sm tabular-nums text-[var(--ink-500)]">{pendingOrgs.length}</span></h2>
              {pendingOrgs.length === 0 ? <Empty title="Aucun organisateur en attente" /> : (
                <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
                  {pendingOrgs.map(org => memberRow(org, <>
                    <Button size="sm" onClick={() => handleVerifyOrg(org)}>Vérifier</Button>
                    <Button size="sm" variant="outline" onClick={() => { setRejectOrgOpen(org); setRejectReason('') }}>Refuser</Button>
                  </>))}
                </ul>
              )}
            </section>
            <section className="space-y-3">
              <h2 className="font-display text-xl text-[var(--ink-950)]">Tous les organisateurs</h2>
              {allOrgs.length === 0 && !loading ? <Empty title="Aucun organisateur pour le moment" /> : (
                <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
                  {allOrgs.map(org => memberRow(org, <>
                    <span className="me-2 text-xs text-[var(--ink-700)]">{org.is_verified ? 'Vérifié' : 'Non vérifié'}</span>
                    <Button size="sm" variant="ghost" onClick={() => setWarnOpen(org)}>Avertir</Button>
                    {org.is_banned
                      ? <Button size="sm" variant="ghost" onClick={() => handleUnbanUser(org)}>Réactiver</Button>
                      : <Button size="sm" variant="ghost" onClick={() => setBanConfirm(org)}>Suspendre</Button>}
                  </>))}
                </ul>
              )}
            </section>
          </div>
        )}

        {activeTab === 'logs' && <AdminActivity />}

        {activeTab === 'settings' && (
          <section className="space-y-3">
            <p className="text-sm text-[var(--ink-700)]">Réglages communs à toute la plateforme. Chaque valeur est enregistrée quand vous quittez le champ.</p>
            {settings.length === 0 && !loading ? <Empty title="Aucun paramètre" description="Les réglages apparaîtront ici une fois ajoutés dans la base." /> : (
              <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
                {settings.map(s => (
                  <li key={s.key} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <label htmlFor={`setting-${s.key}`} className="font-mono text-sm text-[var(--ink-950)]">{s.key}</label>
                      {s.description && <p className="text-xs text-[var(--ink-700)]">{s.description}</p>}
                    </div>
                    <input id={`setting-${s.key}`} defaultValue={s.value} className={`w-40 ${fieldClass}`}
                      onBlur={e => { if (e.target.value !== s.value) void handleUpdateSetting(s.key, e.target.value) }} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {activeTab === 'monitoring' && <RuntimeErrors />}
      </div>

      <Modal isOpen={!!warnOpen} onClose={() => setWarnOpen(null)} title="Envoyer un avertissement" size="sm">
        {warnOpen && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--ink-700)]"><strong className="text-[var(--ink-950)]">{warnOpen.full_name}</strong> recevra ce message de l’équipe EventDZ.</p>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-[var(--ink-800)]">Message</span>
              <textarea value={warnMsg} onChange={e => setWarnMsg(e.target.value)} rows={4} maxLength={1000}
                className={`w-full resize-none ${fieldClass} px-4 py-3`} />
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setWarnOpen(null)}>Annuler</Button>
              <Button onClick={handleSendWarning} disabled={!warnMsg.trim()}>Envoyer</Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        isOpen={!!banConfirm}
        onClose={() => setBanConfirm(null)}
        onConfirm={() => banConfirm && handleBanUser(banConfirm)}
        title="Suspendre ce compte ?"
        message={`${banConfirm?.full_name ?? ''} ne pourra plus utiliser EventDZ et recevra une notification.`}
        confirmLabel="Suspendre"
        danger
      />

      <Modal isOpen={!!rejectOrgOpen} onClose={() => setRejectOrgOpen(null)} title="Refuser la vérification" size="sm">
        {rejectOrgOpen && (
          <div className="space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-sm text-[var(--ink-700)]">Motif envoyé à <strong className="text-[var(--ink-950)]">{rejectOrgOpen.full_name}</strong></span>
              <textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)} rows={3} maxLength={1000}
                className={`w-full resize-none ${fieldClass} px-4 py-3`} />
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setRejectOrgOpen(null)}>Annuler</Button>
              <Button variant="danger" onClick={handleRejectOrg} disabled={!rejectReason.trim()}>Refuser</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={!!selectedUser} onClose={() => setSelectedUser(null)} title="Membre" size="md">
        {selectedUser && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar person={selectedUser} size={56} />
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 font-display text-xl text-[var(--ink-950)]">{selectedUser.full_name}{selectedUser.is_verified && <VerifiedBadge />}</p>
                <p className="text-sm text-[var(--ink-700)]">{[selectedUser.username && `@${selectedUser.username}`, roleLabel(selectedUser.role), selectedUser.is_banned && 'Suspendu'].filter(Boolean).join(' · ')}</p>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              {[
                { label: 'Email', value: selectedUser.email },
                { label: 'Téléphone', value: selectedUser.phone ?? 'Non renseigné' },
                { label: 'Wilaya', value: WILAYAS.find(w => w.id === selectedUser.wilaya_id)?.name_fr ?? 'Non renseignée' },
                { label: 'Inscrit le', value: formatDate(selectedUser.created_at, 'fr', 'd MMMM yyyy') },
              ].map(field => (
                <div key={field.label} className="min-w-0">
                  <dt className="text-xs text-[var(--ink-500)]">{field.label}</dt>
                  <dd className="truncate text-[var(--ink-950)]">{field.value}</dd>
                </div>
              ))}
            </dl>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-[var(--ink-800)]">Rôle</legend>
              <div className="grid grid-cols-2 gap-2">
                {ROLES.map(role => (
                  <button key={role} type="button" aria-pressed={selectedUser.role === role} onClick={() => handleChangeRole(selectedUser, role)}
                    className={`rounded-lg border px-3 py-2 text-sm transition-colors ${selectedUser.role === role
                      ? 'border-[var(--brand)] font-semibold text-[var(--ink-950)]'
                      : 'border-[var(--line)] text-[var(--ink-700)] hover:bg-[var(--bg-muted)]'}`}>
                    {roleLabel(role)}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="flex gap-2 border-t border-[var(--line)] pt-4">
              <Button variant="ghost" size="sm" onClick={() => setWarnOpen(selectedUser)}>Avertir</Button>
              {selectedUser.role !== 'admin' && (selectedUser.is_banned
                ? <Button variant="outline" size="sm" onClick={() => handleUnbanUser(selectedUser)}>Réactiver</Button>
                : <Button variant="danger" size="sm" onClick={() => { setBanConfirm(selectedUser); setSelectedUser(null) }}>Suspendre</Button>)}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
