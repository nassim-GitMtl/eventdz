'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Calendar, Users, Star, DollarSign, PlusCircle,
  Edit, Trash2, Eye, BarChart2, Megaphone, CheckSquare, Check, X, CalendarPlus, Download, AlertTriangle, QrCode
} from 'lucide-react'
import { algiersInputNow, fromAlgiersInput, toAlgiersInput } from '@/lib/algiers-time'
import { durationLabel, nextWeeklySlot } from '@/lib/event-draft'
import { errorMessage } from '@/lib/error-message'
import { participantStatusLabel, paymentStatusLabel } from '@/lib/participant-status'
import { deadlineLabel, deadlinePassed } from '@/lib/payment-deadline'
import { checkInBlock, checkInErrorMessage, checkInOpensAt } from '@/lib/check-in'
import { createSupabaseClient } from '@/lib/supabase'
import { useAuth } from '@/hooks/useAuth'
import { useLocale } from '@/hooks/useLocale'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { ParticipantContactCard } from '@/components/dashboard/ParticipantContactCard'
import { EventListSkeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { cn, formatDate, downloadCSV, getEventStatusColor } from '@/lib/utils'
import { eventStatusLabel } from '@/lib/admin-labels'
import { AppShell, type ShellItem } from '@/components/layout/AppShell'
import { OrganizerReviews } from '@/components/events/OutingReviews'
import { getEventParticipants, approveParticipant, rejectParticipant, checkInParticipant, confirmPayment, rejectPayment, createAnnouncement, scheduleEventAgain, approveParticipants } from '@/services/events'
import { getPaymentProofUrl } from '@/services/payments'
import { DateTimePicker } from '@/components/ui/DateTimePicker'
import { Modal } from '@/components/ui/Modal'
import { Textarea, Input } from '@/components/ui/Input'
import toast from 'react-hot-toast'
import type { Event, EventParticipant } from '@/types'
import { RefundRequests } from '@/components/admin/RefundRequests'

type Tab = 'events' | 'drafts' | 'participants' | 'revenue' | 'reviews' | 'analytics'

export default function DashboardPage() {
  const { user, profile, isOrganizer, loading: authLoading } = useAuth()
  const { t, locale } = useLocale()
  const router = useRouter()

  const [activeTab, setActiveTab] = useState<Tab>('events')
  const [events, setEvents] = useState<Event[]>([])
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)
  const [participants, setParticipants] = useState<EventParticipant[]>([])
  const [contactFor, setContactFor] = useState<EventParticipant | null>(null)
  const [loading, setLoading] = useState(true)
  const [participantsLoading, setParticipantsLoading] = useState(false)
  const [announcementModal, setAnnouncementModal] = useState(false)
  const [announcement, setAnnouncement] = useState({ title: '', content: '', urgent: false })
  const [searchParticipant, setSearchParticipant] = useState('')
  const [proofReview, setProofReview] = useState<{ participantId: string; url: string } | null>(null)
  const [reviewBusy, setReviewBusy] = useState(false)

  // /dashboard?event=<id> (from a notification or "Gérer mon événement") opens that event's participants.
  // Captured once per visit, to flag payments past their deadline.
  const [openedAt] = useState(() => Date.now())
  const [requestedEvent, setRequestedEvent] = useState(() =>
    typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('event'))
  if (requestedEvent && events.length) {
    const match = events.find(event => event.id === requestedEvent)
    setRequestedEvent(null)
    if (match) { setSelectedEvent(match); setActiveTab('participants') }
  }

  const supabase = createSupabaseClient()

  const userId = user?.id
  // Bumping a version re-runs the matching effect; each run ignores results
  // from earlier runs, so fast tab/event switches never show stale data.
  const [eventsVersion, setEventsVersion] = useState(0)
  const [participantsVersion, setParticipantsVersion] = useState(0)
  const fetchEvents = () => setEventsVersion(value => value + 1)
  const reloadParticipants = () => setParticipantsVersion(value => value + 1)
  const selectedEventId = selectedEvent?.id

  useEffect(() => {
    if (authLoading) return
    if (!userId) { router.push('/login'); return }
    let active = true
    const load = async () => {
      setLoading(true)
      try {
        const { data, error } = await supabase
          .from('events')
          .select(`*, category:event_categories(*), wilaya:wilayas(*), images:event_images(*)`)
          .eq('organizer_id', userId)
          .order('created_at', { ascending: false })
        if (error) throw error
        if (active) setEvents((data as unknown as Event[]) ?? [])
      } catch {
        if (active) toast.error('Impossible de charger vos événements. Réessayez en actualisant la page.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [userId, authLoading, router, supabase, eventsVersion])

  useEffect(() => {
    if (!selectedEventId) return
    let active = true
    const load = async () => {
      setParticipantsLoading(true)
      try {
        const data = await getEventParticipants(selectedEventId)
        if (active) setParticipants(data)
      } catch {
        if (active) toast.error('Impossible de charger les participants.')
      } finally {
        if (active) setParticipantsLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [selectedEventId, participantsVersion])

  const publishedEvents = events.filter(e => !['draft', 'pending_approval', 'archived'].includes(e.status))
  const drafts = events.filter(e => ['draft', 'pending_approval'].includes(e.status))
  const totalRevenue = events.reduce((sum, e) => sum + (e.pricing_type !== 'free' ? e.price * e.current_participants : 0), 0)
  const totalParticipants = events.reduce((sum, e) => sum + e.current_participants, 0)

  const tabs: (ShellItem & { key: Tab })[] = [
    { key: 'events', label: t('myEvents'), icon: Calendar },
    { key: 'drafts', label: t('drafts'), icon: Edit },
    { key: 'participants', label: t('participants'), icon: Users },
    { key: 'revenue', label: t('revenue'), icon: DollarSign },
    { key: 'reviews', label: t('reviews'), icon: Star },
    { key: 'analytics', label: t('analytics'), icon: BarChart2 },
  ]

  const [participantFilter, setParticipantFilter] = useState<'all' | 'pending' | 'waitlisted'>('all')
  const [bulkBusy, setBulkBusy] = useState(false)
  const pendingRequests = participants.filter(p => p.status === 'pending')
  const waitlisted = participants.filter(p => p.status === 'waitlisted')
  const filteredParticipants = participants.filter(p =>
    (participantFilter === 'all' || p.status === participantFilter) &&
    (!searchParticipant || p.profile?.full_name?.toLowerCase().includes(searchParticipant.toLowerCase()) ||
      p.profile?.email?.toLowerCase().includes(searchParticipant.toLowerCase()))
  )

  const handleApproveAll = async () => {
    if (!selectedEvent || bulkBusy || !pendingRequests.length) return
    const seats = selectedEvent.max_participants == null ? null : Math.max(0, selectedEvent.max_participants - selectedEvent.current_participants)
    const warning = seats != null && seats < pendingRequests.length ? `\nIl reste ${seats} place${seats > 1 ? 's' : ''} : les premières demandes seront acceptées, dans l’ordre d’arrivée.` : ''
    if (!confirm(`Accepter ${pendingRequests.length} demande${pendingRequests.length > 1 ? 's' : ''} ?${warning}`)) return
    setBulkBusy(true)
    try {
      const oldestFirst = [...pendingRequests].sort((a, b) => a.created_at.localeCompare(b.created_at)).map(p => p.id)
      const result = await approveParticipants(oldestFirst, selectedEvent.id, selectedEvent.title)
      const accepted = `${result.approved} demande${result.approved > 1 ? 's' : ''} acceptée${result.approved > 1 ? 's' : ''}`
      if (result.full) toast(`${accepted}. L’événement est complet : ${result.remaining} demande${result.remaining > 1 ? 's restent' : ' reste'} en attente.`)
      else if (result.failed) toast(`${accepted}. ${result.failed} n’a pas pu être traitée, réessayez.`)
      else toast.success(accepted)
      if (result.approved && !result.notified) toast('Les notifications n’ont pas pu être envoyées.')
      reloadParticipants()
      fetchEvents()
    } catch (error) { toast.error(errorMessage(error)) }
    finally { setBulkBusy(false) }
  }

  const handleApprove = async (id: string) => {
    try {
      const { notified } = await approveParticipant(id)
      if (notified) toast.success('Participant approuvé')
      else toast('Participant approuvé, mais la notification n’a pas pu être envoyée.')
      reloadParticipants()
    }
    catch { toast.error(t('somethingWentWrong')) }
  }
  const handleReject = async (id: string) => {
    try {
      const { notified } = await rejectParticipant(id)
      if (notified) toast.success('Participant rejeté')
      else toast('Participant rejeté, mais la notification n’a pas pu être envoyée.')
      reloadParticipants()
    }
    catch { toast.error(t('somethingWentWrong')) }
  }
  const handleCheckIn = async (id: string) => {
    try { await checkInParticipant(id); toast.success('Présence enregistrée'); reloadParticipants() }
    catch (error) { toast.error(checkInErrorMessage(error)) }
  }
  const handleConfirmPayment = async (id: string) => {
    if (reviewBusy) return
    setReviewBusy(true)
    try { await confirmPayment(id); setProofReview(null); toast.success('Paiement confirmé'); reloadParticipants() }
    catch { toast.error(t('somethingWentWrong')) }
    finally { setReviewBusy(false) }
  }
  const handleRejectPayment = async (id: string) => {
    if (reviewBusy) return
    setReviewBusy(true)
    try { await rejectPayment(id); setProofReview(null); toast.success('Preuve refusée'); reloadParticipants() }
    catch { toast.error(t('somethingWentWrong')) }
    finally { setReviewBusy(false) }
  }
  const handleReviewProof = async (id: string) => {
    try { setProofReview({ participantId: id, url: await getPaymentProofUrl(id) }) }
    catch { toast.error('Impossible de charger la preuve de paiement.') }
  }

  const handleExportCSV = () => {
    const data = filteredParticipants.map(p => ({
      Nom: p.profile?.full_name ?? '', Email: p.profile?.email ?? '',
      Téléphone: p.profile?.phone ?? '', Statut: participantStatusLabel(p.status).label,
      Paiement: p.payment_status ? paymentStatusLabel(p.payment_status).label : '',
      "Date d'inscription": formatDate(p.created_at, locale, 'dd/MM/yyyy HH:mm'),
      "Contact urgence": p.emergency_contact_name ?? '',
      "Téléphone urgence": p.emergency_contact_phone ?? '',
      Message: p.notes ?? '',
    }))
    downloadCSV(data, `participants-${selectedEvent?.title}.csv`)
  }

  const handleAnnouncement = async () => {
    if (!user || !selectedEvent || !announcement.title || !announcement.content) return
    try {
      const { notified, recipients } = await createAnnouncement(selectedEvent.id, user.id, announcement.title, announcement.content, announcement.urgent)
      if (!recipients) toast.success('Annonce publiée. Aucun participant confirmé à prévenir pour le moment.')
      else if (notified) toast.success(`${announcement.urgent ? 'Alerte urgente envoyée' : 'Annonce envoyée'} à ${recipients} participant${recipients > 1 ? 's' : ''}`)
      else toast('Annonce publiée, mais les notifications n’ont pas pu être envoyées.')
      setAnnouncementModal(false)
      setAnnouncement({ title: '', content: '', urgent: false })
    } catch { toast.error(t('somethingWentWrong')) }
  }

  // "Nouvelle date": copy an outing (photos, programme included) to a new start time.
  const [repeatFor, setRepeatFor] = useState<Event | null>(null)
  const [repeatStart, setRepeatStart] = useState('')
  const [repeatBusy, setRepeatBusy] = useState(false)
  const [repeatMin, setRepeatMin] = useState('')
  const openRepeat = (event: Event) => {
    setRepeatStart(toAlgiersInput(nextWeeklySlot(event.start_date)))
    setRepeatMin(algiersInputNow())
    setRepeatFor(event)
  }
  const handleRepeatEvent = async () => {
    if (!repeatFor || !user || repeatBusy) return
    if (!repeatStart || repeatStart < algiersInputNow()) { toast.error('Choisissez une date à venir.'); return }
    setRepeatBusy(true)
    try {
      const id = await scheduleEventAgain(repeatFor.id, user.id, fromAlgiersInput(repeatStart))
      toast.success('Brouillon créé. Vérifiez-le puis envoyez-le en modération.')
      router.push(`/events/create?edit=${id}`)
    } catch (error) { toast.error(errorMessage(error, 'Impossible de créer la nouvelle date.')) }
    finally { setRepeatBusy(false) }
  }

  const handleDeleteEvent = async (eventId: string) => {
    if (!confirm('Retirer cet événement ? Il ne sera plus visible dans vos brouillons.')) return
    try {
      // Only administrators may DELETE events (RLS), so organizers archive instead.
      // A blocked write returns zero rows rather than an error: require one row back.
      await supabase.from('events').update({ status: 'archived', updated_at: new Date().toISOString() })
        .eq('id', eventId).select('id').single().throwOnError()
      toast.success('Événement retiré')
      fetchEvents()
    } catch { toast.error(t('somethingWentWrong')) }
  }

  if (authLoading) return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="animate-spin rounded-full h-8 w-8 border-2 border-[var(--brand)] border-t-transparent" />
    </div>
  )
  if (!user) return null

  return (
    <AppShell
      title="Tableau de bord"
      subtitle={profile?.role === 'verified_organizer'
        ? <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent)]">Organisateur vérifié</span>
        : 'Vos sorties et vos participants, au même endroit'}
      items={tabs}
      active={activeTab}
      onSelect={key => setActiveTab(key as Tab)}
      action={
        <Link href={isOrganizer ? '/events/create' : '/organizer-access'}>
          <Button>
            <PlusCircle className="w-4 h-4" />
            {isOrganizer ? t('createEvent') : 'Demander un accès'}
          </Button>
        </Link>
      }
      headerExtra={isOrganizer && (
        <Link href="/dashboard/check-in" className="inline-flex items-center gap-2 rounded-full border border-[var(--line-strong)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-800)] transition-colors hover:bg-[var(--bg-muted)]">
          <QrCode className="h-4 w-4" aria-hidden="true" />Scanner les billets QR
        </Link>
      )}
    >
      {isOrganizer && <RefundRequests />}
      <div className="grid grid-cols-2 gap-3 mb-6 sm:gap-4 xl:grid-cols-4">
        {[
          { label: 'Événements publiés', value: publishedEvents.length, icon: <Calendar className="h-4 w-4" /> },
          { label: 'Participants', value: totalParticipants, icon: <Users className="h-4 w-4" /> },
          { label: 'Revenus estimés', value: `${totalRevenue.toLocaleString()} DA`, icon: <DollarSign className="h-4 w-4" /> },
          { label: 'Brouillons et demandes', value: drafts.length, icon: <Edit className="h-4 w-4" /> },
        ].map((stat, i) => (
          <div key={i} className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-4 sm:p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-700)]">
              <span className="text-[var(--brand-dark)]">{stat.icon}</span>
              {stat.label}
            </div>
            <p className="mt-3 font-display text-[1.75rem] leading-none tabular-nums text-[var(--ink-950)] sm:text-[2rem]">{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Events tab */}
      {activeTab === 'events' && (
        loading ? <EventListSkeleton count={4} /> :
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
              <div key={event.id} className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getEventStatusColor(event.status)}`}>
                        {eventStatusLabel(event.status, event.end_date, openedAt)}
                      </span>
                      {event.is_featured && <span className="text-xs text-[var(--brand-dark)] font-medium">À la une</span>}
                    </div>
                    <h3 className="font-semibold text-[var(--ink-950)] truncate">{event.title}</h3>
                    <p className="text-sm text-[var(--ink-700)] mt-0.5">
                      {formatDate(event.start_date, locale, 'EEE d MMM yyyy')} · {event.current_participants} participants
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Link href={`/events/${event.id}`} aria-label={`Voir ${event.title}`} title="Voir" className="icon-btn h-9 w-9 text-[var(--ink-500)] hover:text-[var(--ink-950)]">
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link href={`/events/create?edit=${event.id}`} aria-label={`Modifier ${event.title}`} title="Modifier" className="icon-btn h-9 w-9 text-[var(--ink-500)] hover:text-[var(--ink-950)]">
                      <Edit className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <button type="button" onClick={() => openRepeat(event)} aria-label={`Nouvelle date pour ${event.title}`} title="Nouvelle date" className="icon-btn h-9 w-9 text-[var(--ink-500)] hover:text-[var(--ink-950)]">
                      <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => { setSelectedEvent(event); setActiveTab('participants') }} aria-label={`Participants de ${event.title}`} title="Participants" className="icon-btn h-9 w-9 text-[var(--ink-500)] hover:text-[var(--ink-950)]">
                      <Users className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* Drafts tab */}
      {activeTab === 'drafts' && (
        drafts.length === 0 ? (
          <EmptyState icon="📝" title="Aucun brouillon" />
        ) : (
          <div className="space-y-3">
            {drafts.map(event => (
              <div key={event.id} className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <Badge variant={event.status === 'pending_approval' ? 'warning' : 'default'}>
                      {event.status === 'pending_approval' ? 'En attente de modération' : 'Brouillon'}
                    </Badge>
                    <h3 className="font-semibold text-[var(--ink-950)] mt-2">{event.title}</h3>
                  </div>
                  <div className="flex gap-2">
                    <Link href={`/events/create?edit=${event.id}`}>
                      <Button size="sm" variant="outline"><Edit className="w-3 h-3" /> Modifier</Button>
                    </Link>
                    <button type="button" onClick={() => handleDeleteEvent(event.id)} aria-label={`Retirer ${event.title}`} title="Retirer" className="rounded-full p-2 text-[var(--danger)] transition-colors hover:bg-[var(--danger-soft)]">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* Participants tab */}
      {activeTab === 'participants' && (
        <div>
          <div className="mb-4">
            <select
              value={selectedEvent?.id ?? ''}
              onChange={e => setSelectedEvent(events.find(ev => ev.id === e.target.value) ?? null)}
              className="w-full rounded-[var(--radius-md)] border-[1.5px] border-[var(--line-strong)] bg-white px-4 py-3 text-sm text-[var(--ink-950)] focus:border-[var(--brand-dark)] focus:outline-none sm:w-auto"
            >
              <option value="">Sélectionner un événement</option>
              {events.map(ev => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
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
                <Button variant="outline" size="sm" onClick={handleExportCSV}><Download className="h-4 w-4" aria-hidden="true" />Exporter CSV</Button>
                <Button size="sm" onClick={() => setAnnouncementModal(true)}>
                  <Megaphone className="h-4 w-4" aria-hidden="true" /> Annonce
                </Button>
              </div>

              <div className="mb-4 flex flex-wrap items-center gap-2">
                <div role="group" aria-label="Filtrer les participants" className="flex flex-wrap gap-1 rounded-[var(--radius-md)] bg-[var(--bg-muted)] p-1">
                  {([
                    ['all', 'Tous', participants.length],
                    ['pending', 'Demandes en attente', pendingRequests.length],
                    ['waitlisted', 'Liste d’attente', waitlisted.length],
                  ] as const).map(([value, label, count]) => (
                    <button key={value} type="button" aria-pressed={participantFilter === value} onClick={() => setParticipantFilter(value)}
                      className={cn('min-h-9 rounded-[var(--radius-sm)] px-3 text-xs font-semibold transition-colors',
                        participantFilter === value ? 'bg-white text-[var(--ink-950)] shadow-sm' : 'text-[var(--ink-700)] hover:text-[var(--ink-950)]')}>
                      {label} <span className="tabular-nums text-[var(--ink-500)]">{count}</span>
                    </button>
                  ))}
                </div>
                {pendingRequests.length > 0 && (
                  <Button size="sm" variant="success" className="ms-auto" loading={bulkBusy} onClick={handleApproveAll}>
                    <Check className="h-4 w-4" aria-hidden="true" />Tout accepter ({pendingRequests.length})
                  </Button>
                )}
              </div>

              {participantsLoading ? (
                <div className="text-center py-8 text-[var(--ink-500)]">Chargement...</div>
              ) : filteredParticipants.length === 0 ? (
                <EmptyState icon="👥" title="Aucun participant" />
              ) : (
                <div className="space-y-2">
                  {filteredParticipants.map(p => {
                    // "Présent" only when the database will accept it; otherwise say when it will.
                    const block = selectedEvent ? checkInBlock(selectedEvent, p, openedAt) : 'not_published'
                    const checkInHint = block === 'unpaid' ? 'Présent possible une fois le paiement confirmé'
                      : block === 'too_early' && selectedEvent ? `Présent possible dès le ${deadlineLabel(checkInOpensAt(selectedEvent.start_date))}`
                      : null
                    return (
                    <div key={p.id} className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <button type="button" aria-label={`Voir la fiche de ${p.profile?.full_name ?? 'ce participant'}`} onClick={() => setContactFor(p)} className="block max-w-full truncate text-start text-sm font-semibold text-[var(--ink-950)] underline-offset-2 hover:underline">{p.profile?.full_name}</button>
                          <p className="truncate text-xs text-[var(--ink-700)]">{p.profile?.email}</p>
                          <div className="mt-2 flex flex-wrap gap-1">
                            <Badge variant={participantStatusLabel(p.status).tone}>{participantStatusLabel(p.status).label}</Badge>
                            {p.payment_status && <Badge variant={paymentStatusLabel(p.payment_status).tone}>{paymentStatusLabel(p.payment_status).label}</Badge>}
                            {(p.status === 'payment_pending' || p.status === 'approved') && selectedEvent && selectedEvent.pricing_type !== 'free' && !['proof_uploaded', 'confirmed'].includes(p.payment_status ?? '') && deadlinePassed(selectedEvent.start_date, selectedEvent.payment_deadline_hours, openedAt) && <Badge variant="danger">Paiement en retard</Badge>}
                          </div>
                          {checkInHint && <p className="mt-2 text-xs text-[var(--ink-700)]">{checkInHint}</p>}
                        </div>
                        <div className="flex shrink-0 flex-wrap justify-end gap-1">
                          {(p.status === 'pending' || p.status === 'waitlisted') && (
                            <>
                              <Button size="sm" variant="success" aria-label={`Accepter ${p.profile?.full_name ?? 'ce participant'}`} onClick={() => handleApprove(p.id)}><Check className="h-4 w-4" aria-hidden="true" />Accepter</Button>
                              <Button size="sm" variant="outline" aria-label={`Refuser ${p.profile?.full_name ?? 'ce participant'}`} onClick={() => handleReject(p.id)}><X className="h-4 w-4" aria-hidden="true" />Refuser</Button>
                            </>
                          )}
                          {p.payment_status === 'proof_uploaded' && (
                            <Button size="sm" onClick={() => handleReviewProof(p.id)}>Vérifier la preuve</Button>
                          )}
                          {block === null && (
                            <Button size="sm" variant="secondary" aria-label={`Marquer ${p.profile?.full_name ?? 'ce participant'} présent`} onClick={() => handleCheckIn(p.id)}>
                              <CheckSquare className="h-4 w-4" aria-hidden="true" />Présent
                            </Button>
                          )}
                        </div>
                      </div>
                      {(p.notes || p.emergency_contact_name) && (
                        <dl className="mt-3 space-y-1.5 border-t border-[var(--line)] pt-3 text-xs">
                          {p.notes && <div className="flex gap-2"><dt className="shrink-0 text-[var(--ink-500)]">Message</dt><dd dir="auto" className="whitespace-pre-wrap break-words text-[var(--ink-800)] [overflow-wrap:anywhere]">{p.notes}</dd></div>}
                          {p.emergency_contact_name && <div className="flex gap-2"><dt className="shrink-0 text-[var(--ink-500)]">Urgence</dt><dd className="text-[var(--ink-800)]">{p.emergency_contact_name}{p.emergency_contact_phone && <> · <a className="tabular-nums underline" href={`tel:${p.emergency_contact_phone.replace(/[^\d+]/g, '')}`}>{p.emergency_contact_phone}</a></>}</dd></div>}
                        </dl>
                      )}
                    </div>
                    )
                  })}
                </div>
              )}
              <ParticipantContactCard participant={contactFor} onClose={() => setContactFor(null)} />
            </>
          )}
        </div>
      )}

      {/* Revenue tab */}
      {activeTab === 'revenue' && (
        <div className="space-y-4">
          <div className="rounded-[var(--radius-3xl)] bg-[var(--forest)] p-6 text-center text-white">
            <p className="mb-1 text-sm text-[var(--forest-ink)]/75">Revenus totaux estimés</p>
            <p className="font-display text-[2.8rem] leading-none">{totalRevenue.toLocaleString()} DA</p>
            <p className="mt-2 text-sm text-[var(--forest-ink)]/65">Basé sur {totalParticipants} participants</p>
          </div>
          <div className="space-y-2">
            {publishedEvents.filter(e => e.pricing_type !== 'free').map(event => (
              <div key={event.id} className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white flex items-center justify-between p-4">
                <div>
                  <p className="font-semibold text-[var(--ink-950)]">{event.title}</p>
                  <p className="text-sm text-[var(--ink-700)]">{event.current_participants} participants × {event.price} DA</p>
                </div>
                <p className="font-bold text-[var(--accent)]">{(event.price * event.current_participants).toLocaleString()} DA</p>
              </div>
            ))}
          </div>
          <div className="rounded-[var(--radius-xl)] bg-[var(--brand-light)] p-4">
            <p className="text-sm text-[var(--ink-800)]">
              Les revenus affichés sont des estimations. Le suivi précis des paiements est disponible dans la section Participants.
            </p>
          </div>
        </div>
      )}

      {/* Analytics tab */}
      {activeTab === 'reviews' && <OrganizerReviews organizerId={user.id} empty={<EmptyState icon="⭐" title="Aucun avis reçu" description="Les avis reçus après vos sorties apparaîtront ici." />} />}

      {activeTab === 'analytics' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {[
            { label: 'Vues totales', value: events.reduce((s, e) => s + (e.views_count ?? 0), 0).toLocaleString('fr-FR') },
            { label: 'Sauvegardes', value: events.reduce((s, e) => s + (e.saves_count ?? 0), 0).toLocaleString('fr-FR') },
            // Only outings with a set number of places can fill up.
            { label: 'Taux de remplissage', value: (() => {
              const limited = publishedEvents.filter(e => (e.max_participants ?? 0) > 0)
              const places = limited.reduce((s, e) => s + (e.max_participants ?? 0), 0)
              return places ? `${Math.round(limited.reduce((s, e) => s + e.current_participants, 0) / places * 100)} %` : '—'
            })() },
          ].map(stat => (
            <div key={stat.label} className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-5">
              <p className="text-xs font-medium text-[var(--ink-700)]">{stat.label}</p>
              <p className="mt-2 font-display text-[2rem] leading-none tabular-nums text-[var(--ink-950)]">{stat.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Announcement modal */}
      <Modal isOpen={!!repeatFor} onClose={() => { if (!repeatBusy) setRepeatFor(null) }} title="Nouvelle date" size="sm">
        {repeatFor && (
          <form onSubmit={submitEvent => { submitEvent.preventDefault(); void handleRepeatEvent() }} className="space-y-4">
            <p className="text-sm leading-relaxed text-[var(--ink-700)]">
              « {repeatFor.title} » est copié avec ses photos, son programme, son lieu et ses tarifs. Vous pourrez tout vérifier avant de l’envoyer en modération.
            </p>
            <DateTimePicker label="Début (heure d’Algérie)" required min={repeatMin} value={repeatStart} onChange={setRepeatStart}
              hint={`Même durée que l’original : ${durationLabel(repeatFor.start_date, repeatFor.end_date)}`} />
            <div className="flex gap-2">
              <Button type="button" variant="outline" fullWidth disabled={repeatBusy} onClick={() => setRepeatFor(null)}>Annuler</Button>
              <Button type="submit" fullWidth loading={repeatBusy}>Créer le brouillon</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal isOpen={!!proofReview} onClose={() => { if (!reviewBusy) setProofReview(null) }} title="Vérifier le paiement" size="md">
        {proofReview && <div className="space-y-5">
          <p className="text-sm text-[var(--ink-700)]">Comparez le justificatif avec le paiement reçu avant de confirmer. Le lien privé expire après cinq minutes.</p>
          <a href={proofReview.url} target="_blank" rel="noopener noreferrer" className="inline-flex font-semibold text-[var(--brand-dark)] underline">Ouvrir le justificatif</a>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" disabled={reviewBusy} onClick={() => handleRejectPayment(proofReview.participantId)}>Refuser la preuve</Button>
            <Button loading={reviewBusy} disabled={reviewBusy} onClick={() => handleConfirmPayment(proofReview.participantId)}>Confirmer le paiement</Button>
          </div>
        </div>}
      </Modal>
      <Modal isOpen={announcementModal} onClose={() => setAnnouncementModal(false)} title="Envoyer une annonce" size="md">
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
          <label className={cn('flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border p-3 transition-colors', announcement.urgent ? 'border-[var(--danger)]/25 bg-[var(--danger-soft)]' : 'border-[var(--line)] bg-white')}>
            <input type="checkbox" checked={announcement.urgent} onChange={e => setAnnouncement(prev => ({ ...prev, urgent: e.target.checked }))} className="mt-0.5 h-4 w-4 accent-[var(--danger)]" />
            <span className="text-sm">
              <span className="flex items-center gap-1.5 font-semibold text-[var(--ink-950)]"><AlertTriangle className="h-4 w-4 text-[var(--danger)]" aria-hidden="true" />Urgent</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-[var(--ink-500)]">Changement de dernière minute : prévient aussi les membres en attente, même s’ils ont coupé les annonces, et l’épingle dans le groupe de l’événement.</span>
            </span>
          </label>
          <Button fullWidth onClick={handleAnnouncement} disabled={!announcement.title || !announcement.content}>
            {announcement.urgent ? 'Envoyer l’alerte urgente' : 'Envoyer à tous les participants'}
          </Button>
        </div>
      </Modal>
    </AppShell>
  )
}
