'use client'

import { useState, useEffect, useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createSupabaseClient } from '@/lib/supabase'
import {
  Calendar, MapPin, Users, Share2, Heart, Flag,
  CheckCircle, Clock, ChevronLeft, ExternalLink,
  MessageSquare, Star, Globe, ClipboardList, ShieldAlert,
  Hourglass, Phone, UserRound, MessageCircle, Link2, CreditCard
} from 'lucide-react'
import { CategoryIcon } from '@/components/events/CategoryIcon'
import { EventPoster, getWilayaCode } from '@/components/events/EventPoster'
import { FollowButton } from '@/components/events/FollowButton'
import { PackingList } from '@/components/events/PackingList'
import { EventMap } from '@/components/events/EventMap'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { Badge, VerifiedBadge, FreeBadge, FeaturedBadge } from '@/components/ui/Badge'
import { Avatar } from '@/components/ui/Avatar'
import { Modal } from '@/components/ui/Modal'
import { useAuth } from '@/hooks/useAuth'
import { useLocale } from '@/hooks/useLocale'
import { joinEvent, rejoinEvent, saveEvent, unsaveEvent, reportEvent, isEventSaved } from '@/services/events'
import { formatDate, formatPrice, getWhatsAppShareUrl, getFacebookShareUrl } from '@/lib/utils'
import toast from 'react-hot-toast'
import { buildEventCalendar } from '@/lib/calendar'
import { RegistrationActions } from '@/components/events/RegistrationActions'
import { errorMessage } from '@/lib/error-message'
import { socialLink } from '@/lib/event-media'
import { deadlineLabel, paymentDeadline, registrationOpenForPayment } from '@/lib/payment-deadline'
import { canReviewOuting } from '@/lib/reviews'
import { attendedLabel } from '@/lib/event-structured-data'
import { MyBusChecklist } from '@/components/events/MyBusChecklist'
import { OutingReviews } from '@/components/events/OutingReviews'
import type { Event } from '@/types'
import type { EventParticipant } from '@/types'

interface Props {
  event: Event
}

export function EventDetailClient({ event }: Props) {
  const { user, profile } = useAuth()
  const { t, locale } = useLocale()
  const router = useRouter()

  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [joining, setJoining] = useState(false)
  const [registration, setRegistration] = useState<EventParticipant | null>(null)
  const [registrationLoading, setRegistrationLoading] = useState(false)
  const joined = !!registration && !['cancelled', 'rejected', 'refunded', 'no_show'].includes(registration.status)
  const [companions, setCompanions] = useState<string[]>([])
  const groupTooLarge = event.max_participants != null && event.current_participants + companions.length + 1 > event.max_participants
  const [showJoinModal, setShowJoinModal] = useState(false)
  const [showShareModal, setShowShareModal] = useState(false)
  const [showReportModal, setShowReportModal] = useState(false)
  const [reportReason, setReportReason] = useState('')
  const [currentImageIndex, setCurrentImageIndex] = useState(0)
  const [joinNote, setJoinNote] = useState('')
  const [contact, setContact] = useState<{ name: string; phone: string } | null>(null)
  const contactName = contact?.name ?? profile?.emergency_contact_name ?? ''
  const contactPhone = contact?.phone ?? profile?.emergency_contact_phone ?? ''
  const contactMissing = event.requires_emergency_contact && (!contactName.trim() || contactPhone.replace(/\D/g, '').length < 9)

  useEffect(() => {
    setSaved(false)
    setRegistration(null)
    if (!user) { setRegistrationLoading(false); return }
    let active = true
    const load = async () => {
      setRegistrationLoading(true)
      try {
        const [saved, { data, error }] = await Promise.all([
          isEventSaved(event.id, user.id),
          createSupabaseClient().from('event_participants').select('*').eq('event_id', event.id).eq('user_id', user.id).maybeSingle(),
        ])
        if (error) throw error
        if (active) {
          setSaved(saved)
          setRegistration(data as unknown as EventParticipant | null)
        }
      } catch {
        if (active) toast.error('Impossible de vérifier votre inscription. Réessayez en rechargeant la page.')
      } finally {
        if (active) setRegistrationLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [event.id, user])

  const images = [...(event.images ?? [])].sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || a.order_index - b.order_index)
  const coverImage = images.find(i => i.is_cover) ?? images[0]
  const remaining = event.max_participants != null
    ? event.max_participants - event.current_participants
    : null
  const isFull = remaining != null && remaining <= 0
  // Captured once per visit: whether the event is already over.
  const [loadedAt] = useState(() => Date.now())
  const hasEnded = new Date(event.end_date).getTime() < loadedAt
  const isOwner = user?.id === event.organizer_id
  const organizerHref = event.organizer?.username ? `/profile/${event.organizer.username}` : null
  const categoryLabel = event.category?.[`name_${locale}` as 'name_fr' | 'name_ar' | 'name_en'] ?? event.category?.name_fr
  const locationLabel = event.city?.name_fr ?? event.wilaya?.name_fr ?? 'Algérie'
  const wilayaCode = event.is_online ? null : getWilayaCode(event)
  const registrationClosed = !!registration && ['cancelled', 'rejected', 'refunded', 'no_show'].includes(registration.status)
  const canRejoin = registration?.status === 'cancelled'
  // Paid outings with a payment deadline close to newcomers once it has gone, unless cash on arrival is accepted.
  const paymentDue = event.pricing_type !== 'free' ? paymentDeadline(event.start_date, event.payment_deadline_hours) : null
  const paymentClosed = !registrationOpenForPayment(event, loadedAt)
  const canJoin = !isOwner && !joined && (!registrationClosed || canRejoin) && !hasEnded && !paymentClosed && !(isFull && !event.waitlist_enabled)
  const needsPayment = !isOwner && joined && event.pricing_type !== 'free' && !!registration && ['approved', 'payment_pending'].includes(registration.status)
  const joinLabel = canRejoin ? 'S’inscrire à nouveau' : isFull ? t('waitlist') : event.requires_approval ? t('requestToJoin') : t('joinEvent')
  const priceLabel = event.pricing_type === 'free' ? t('free') : formatPrice(event.price, 'DZD', locale)
  const startJoin = () => user ? setShowJoinModal(true) : router.push(`/login?redirectTo=${encodeURIComponent(`/events/${event.id}`)}`)

  // The mobile booking bar steps aside while the booking card itself is on screen.
  const bookingCardRef = useRef<HTMLDivElement>(null)
  const [bookingCardVisible, setBookingCardVisible] = useState(false)
  useEffect(() => {
    const card = bookingCardRef.current
    if (!card || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => setBookingCardVisible(entry.isIntersecting), { threshold: 0.25 })
    observer.observe(card)
    return () => observer.disconnect()
  }, [])
  // Nothing left to book or pay once the outing is over.
  const showBookingBar = canJoin || (needsPayment && !hasEnded)
  const canReview = !!user && canReviewOuting({ endDate: event.end_date, now: loadedAt, status: registration?.status, isOrganizer: isOwner })

  const handleSave = async () => {
    if (!user) { toast.error(t('loginRequired')); return }
    if (saving) return
    setSaving(true)
    try {
      if (saved) {
        await unsaveEvent(event.id, user.id)
        setSaved(false)
        toast.success('Retiré des favoris')
      } else {
        await saveEvent(event.id, user.id)
        setSaved(true)
        toast.success('Ajouté aux favoris !')
      }
    } catch {
      toast.error(t('somethingWentWrong'))
    } finally {
      setSaving(false)
    }
  }

  const handleJoin = async () => {
    if (!user) { toast.error(t('loginRequired')); return }
    if (contactMissing) { toast.error('Indiquez un contact d’urgence joignable.'); return }
    setJoining(true)
    try {
      const details = { companions: companions.map(name => name.trim()), emergencyContactName: contactName, emergencyContactPhone: contactPhone, notes: joinNote }
      const participation = canRejoin ? await rejoinEvent(event.id, details) : await joinEvent(event.id, user.id, details)
      setRegistration(participation as unknown as EventParticipant)
      setShowJoinModal(false)
      setJoinNote('')
      setCompanions([])
      toast.success(participation.status === 'waitlisted' ? 'Vous êtes sur la liste d’attente'
        : participation.status === 'pending' ? 'Demande envoyée à l’organisateur'
        : event.pricing_type === 'free' ? 'Inscription confirmée' : 'Inscription enregistrée. Vous pouvez maintenant payer.')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('somethingWentWrong'))
    } finally {
      setJoining(false)
    }
  }

  const handleReport = async () => {
    if (!user || !reportReason) return
    try {
      await reportEvent(user.id, event.id, null, reportReason)
      setShowReportModal(false)
      toast.success('Signalement envoyé. Merci !')
    } catch {
      toast.error(t('somethingWentWrong'))
    }
  }

  const handleShare = async (platform: string) => {
    const currentUrl = window.location.href
    try {
      if (platform === 'whatsapp') window.open(getWhatsAppShareUrl(event, window.location.origin), '_blank', 'noopener,noreferrer')
      if (platform === 'facebook') window.open(getFacebookShareUrl(currentUrl), '_blank', 'noopener,noreferrer')
      if (platform === 'copy') {
        await navigator.clipboard.writeText(currentUrl)
        toast.success('Lien copié')
      }
    } catch { toast.error('Impossible de partager le lien. Copiez l’adresse depuis votre navigateur.') }
  }

  // Phones get the native share sheet (WhatsApp, Messenger, SMS…); the
  // preview card comes from the page's Open Graph metadata.
  const openShare = async () => {
    const url = `${window.location.origin}/events/${event.id}`
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: event.title, text: `${event.title} · ${locationLabel}`, url })
        return
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
      }
    }
    setShowShareModal(true)
  }

  const downloadCalendar = () => {
    try {
      const content = buildEventCalendar(event, window.location.origin)
      const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `eventdz-${event.id}.ics`
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) { toast.error(errorMessage(error)) }
  }

  return (
    <div className="app-page">
      {/* Photo header: the outing opens on its photo with the title over it */}
      <header className="relative -mx-2 isolate flex min-h-[420px] flex-col justify-end overflow-hidden bg-[var(--forest)] sm:mx-0 sm:mt-2 sm:min-h-[460px] sm:rounded-[var(--radius-3xl)] lg:min-h-[520px]">
        {coverImage ? (
          <Image
            src={images[currentImageIndex]?.url ?? coverImage.url}
            alt={event.title}
            fill
            sizes="(max-width: 1240px) 100vw, 1240px"
            className="-z-10 object-cover"
            priority
          />
        ) : (
          <EventPoster event={event} size="hero" className="-z-10" />
        )}
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/25 to-black/30" />

        <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 p-4 sm:p-5">
          <Link href="/explore" aria-label="Retour aux événements"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[var(--ink-950)] shadow-sm transition-colors hover:bg-[var(--bg-muted)]">
            <ChevronLeft className="h-5 w-5 rtl:rotate-180" aria-hidden="true" />
          </Link>
          {images.length > 1 && (
            <div className="flex gap-1.5">
              {images.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentImageIndex(i)}
                  aria-label={`Photo ${i + 1} sur ${images.length}`}
                  aria-current={i === currentImageIndex ? 'true' : undefined}
                  className={`h-1.5 rounded-full transition-[width,background-color] ${i === currentImageIndex ? 'w-6 bg-white' : 'w-1.5 bg-white/50'}`}
                />
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <button
              onClick={() => setShowReportModal(true)}
              aria-label="Signaler l’événement"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[var(--ink-950)] shadow-sm transition-colors hover:bg-[var(--bg-muted)]"
            >
              <Flag className="h-4 w-4" />
            </button>
            <button
              onClick={openShare}
              aria-label="Partager l'événement"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[var(--ink-950)] shadow-sm transition-colors hover:bg-[var(--bg-muted)]"
            >
              <Share2 className="h-4 w-4" />
            </button>
            <button
              onClick={handleSave}
              disabled={saving || registrationLoading}
              aria-label={saved ? 'Retirer des favoris' : 'Ajouter aux favoris'}
              aria-pressed={saved}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[var(--ink-950)] shadow-sm transition-colors hover:bg-[var(--bg-muted)]"
            >
              <Heart className={`h-4 w-4 ${saved ? 'fill-[var(--brand)] text-[var(--brand)]' : ''}`} />
            </button>
          </div>
        </div>

        <div className="relative px-5 pb-5 pt-24 sm:px-8 sm:pb-8">
          <div className="mb-3 flex flex-wrap gap-1.5">
            {categoryLabel && <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--brand)] px-2 py-1 text-xs font-bold text-[var(--brand-ink)]">{event.category && <CategoryIcon slug={event.category.slug} className="h-3.5 w-3.5" />}{categoryLabel}</span>}
            {event.is_featured && <FeaturedBadge />}
            {event.is_women_only && <span className="rounded-lg bg-black/35 px-2 py-1 text-xs font-semibold text-white">Femmes</span>}
            {event.is_family_friendly && <span className="rounded-lg bg-black/35 px-2 py-1 text-xs font-semibold text-white">Famille</span>}
          </div>
          <h1 className="max-w-[20ch] font-display text-[2.25rem] leading-[0.98] text-white sm:text-[3rem] lg:text-[3.75rem]">{event.title}</h1>
          <p className="mt-3 flex items-center gap-1.5 text-sm text-white/85">
            {event.is_online ? <Globe className="h-4 w-4" aria-hidden="true" /> : <MapPin className="h-4 w-4" aria-hidden="true" />}
            {event.is_online ? t('online') : [event.meeting_point, locationLabel].filter(Boolean).join(' · ')}
          </p>
        </div>
      </header>

        {/* Content */}
        <div className="grid gap-8 pt-6 sm:pt-8 md:grid-cols-3">
          {/* Left: event info */}
          <div className="md:col-span-2 space-y-6">
            {(event.social_links ?? []).some(link => socialLink(link)) && (
              <section aria-label="Réseaux sociaux" className="flex flex-wrap items-center gap-2">
                <span className="me-1 text-sm text-[var(--ink-500)]">Réseaux sociaux</span>
                {(event.social_links ?? []).map(link => {
                  const safe = socialLink(link)
                  return safe ? <a key={safe.url} href={safe.url} target="_blank" rel="noopener noreferrer nofollow ugc" className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] px-3 py-2 text-sm hover:bg-white">{safe.label}<ExternalLink className="h-3.5 w-3.5" aria-label="Nouvel onglet" /></a> : null
                })}
              </section>
            )}
            {/* Key facts */}
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <div className="flex flex-col gap-2 rounded-[var(--radius-xl)] bg-white p-4">
                <Calendar className="h-5 w-5 shrink-0 text-[var(--brand-dark)]" strokeWidth={1.75} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <dt className="text-xs text-[var(--ink-500)]">Date</dt>
                  <dd className="text-sm font-semibold text-[var(--ink-950)] first-letter:uppercase">{formatDate(event.start_date, locale, 'EEEE d MMMM yyyy')}</dd>
                  <dd className="text-xs tabular-nums text-[var(--ink-700)]">{formatDate(event.start_date, locale, 'HH:mm')}</dd>
                </div>
              </div>

              {(event.wilaya || event.city || event.address) && (
                <div className="flex flex-col gap-2 rounded-[var(--radius-xl)] bg-white p-4">
                  <MapPin className="h-5 w-5 shrink-0 text-[var(--brand-dark)]" strokeWidth={1.75} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs text-[var(--ink-500)]">Lieu</dt>
                    <dd className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-950)]">
                      {wilayaCode && <span className="rounded-[4px] border border-[var(--line-strong)] px-1 text-[10px] leading-4 tabular-nums text-[var(--ink-800)]" aria-label={`Wilaya ${wilayaCode}`}>{wilayaCode}</span>}
                      <span className="truncate">{event.city?.name_fr && event.wilaya?.name_fr && event.city.name_fr !== event.wilaya.name_fr ? `${event.city.name_fr}, ${event.wilaya.name_fr}` : event.city?.name_fr ?? event.wilaya?.name_fr}</span>
                    </dd>
                    {event.address && <dd className="truncate text-xs text-[var(--ink-700)]">{event.address}</dd>}
                  </div>
                </div>
              )}

              {paymentDue && (
                <div className="flex flex-col gap-2 rounded-[var(--radius-xl)] bg-white p-4">
                  <CreditCard className="h-5 w-5 shrink-0 text-[var(--brand-dark)]" strokeWidth={1.75} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs text-[var(--ink-500)]">Paiement</dt>
                    <dd className="text-sm font-semibold text-[var(--ink-950)]">Avant le {deadlineLabel(paymentDue)}</dd>
                    {event.payment_methods?.includes('cash') && <dd className="text-xs text-[var(--ink-700)]">Ou en espèces à l’arrivée</dd>}
                  </div>
                </div>
              )}

              {hasEnded ? event.current_participants > 0 && (
                <div className="flex flex-col gap-2 rounded-[var(--radius-xl)] bg-white p-4">
                  <Users className="h-5 w-5 shrink-0 text-[var(--brand-dark)]" strokeWidth={1.75} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs text-[var(--ink-500)]">Participants</dt>
                    <dd className="text-sm font-semibold tabular-nums text-[var(--ink-950)]">{attendedLabel(event.current_participants)}</dd>
                  </div>
                </div>
              ) : remaining != null && (
                <div className="flex flex-col gap-2 rounded-[var(--radius-xl)] bg-white p-4">
                  <Users className="h-5 w-5 shrink-0 text-[var(--brand-dark)]" strokeWidth={1.75} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs text-[var(--ink-500)]">Participants</dt>
                    <dd className="text-sm font-semibold tabular-nums text-[var(--ink-950)]">{event.current_participants} / {event.max_participants}</dd>
                    <dd className="text-xs text-[var(--ink-700)]">{remaining > 0 ? `${remaining} places restantes` : 'Complet'}</dd>
                  </div>
                  {event.max_participants ? (
                    <span aria-hidden="true" className="h-1.5 w-full shrink-0 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                      <span className="block h-full rounded-full bg-[var(--brand)]" style={{ width: `${Math.min(100, (event.current_participants / event.max_participants) * 100)}%` }} />
                    </span>
                  ) : null}
                </div>
              )}

              {event.is_online && (
                <div className="flex flex-col gap-2 rounded-[var(--radius-xl)] bg-white p-4">
                  <Globe className="h-5 w-5 shrink-0 text-[var(--brand-dark)]" strokeWidth={1.75} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs text-[var(--ink-500)]">Format</dt>
                    <dd className="text-sm font-semibold text-[var(--ink-950)]">Événement en ligne</dd>
                  </div>
                </div>
              )}
            </dl>

            {/* Description */}
            {event.description && (
              <div>
                <h2 className="section-title mb-3">Description</h2>
                <p className="text-[var(--ink-700)] text-sm leading-relaxed whitespace-pre-wrap">{event.description}</p>
              </div>
            )}

            {/* Agenda */}
            {event.agenda && event.agenda.length > 0 && (
              <div>
                <h2 className="section-title mb-3">Programme</h2>
                <div className="space-y-2">
                  {event.agenda.map(item => (
                    <div key={item.id} className="flex gap-3 rounded-[var(--radius-xl)] bg-white p-4">
                      <div className="flex w-16 flex-shrink-0 items-center gap-1 text-xs font-bold text-[var(--brand-dark)]">
                        <Clock className="w-3 h-3" />
                        {item.start_time}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[var(--ink-950)]">{item.title}</p>
                        {item.description && <p className="text-xs text-[var(--ink-700)] mt-0.5">{item.description}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* What's included / What to bring */}
            <div className="grid sm:grid-cols-2 gap-4">
              {event.what_is_included && (
                <div className="rounded-[var(--radius-xl)] bg-white p-4">
                  <h3 className="font-semibold text-[var(--ink-950)] mb-2 flex items-center gap-2 text-sm">
                    <CheckCircle className="w-4 h-4 text-[var(--ink-500)]" aria-hidden="true" /> Ce qui est inclus
                  </h3>
                  <p className="text-sm text-[var(--ink-700)] whitespace-pre-wrap">{event.what_is_included}</p>
                </div>
              )}
              {event.what_to_bring && <PackingList eventId={event.id} text={event.what_to_bring} />}
            </div>

            {/* Rules */}
            {event.rules && (
              <div className="rounded-[var(--radius-xl)] bg-white p-4">
                <h3 className="font-semibold text-[var(--ink-950)] mb-2 flex items-center gap-2 text-sm"><ClipboardList className="w-4 h-4 text-[var(--ink-500)]" aria-hidden="true" /> Règles</h3>
                <p className="text-sm text-[var(--ink-800)] whitespace-pre-wrap">{event.rules}</p>
              </div>
            )}

            {/* Safety notes */}
            {event.safety_notes && (
              <div className="rounded-[var(--radius-xl)] bg-white p-4">
                <h3 className="font-semibold text-[var(--brand-dark)] mb-2 flex items-center gap-2 text-sm"><ShieldAlert className="w-4 h-4" aria-hidden="true" /> Notes de sécurité</h3>
                <p className="text-sm text-[var(--ink-800)] whitespace-pre-wrap">{event.safety_notes}</p>
              </div>
            )}

            {/* Cancellation policy */}
            {event.cancellation_policy && (
              <div>
                <h3 className="font-semibold text-[var(--ink-950)] mb-2 text-sm">Politique d&apos;annulation</h3>
                <p className="text-sm text-[var(--ink-700)]">{event.cancellation_policy}</p>
              </div>
            )}

            {/* Meeting point, directions and map */}
            {!event.is_online && (
              <EventMap meetingPoint={event.meeting_point} address={event.address} city={event.city?.name_fr}
                wilaya={event.wilaya?.name_fr} mapsLink={event.maps_link} />
            )}

            {hasEnded && <OutingReviews event={event} registration={registration} now={loadedAt} />}
          </div>

          {/* Right: join card */}
          <div className="md:col-span-1">
            <div ref={bookingCardRef} className="sticky top-28 space-y-4 rounded-[var(--radius-2xl)] bg-white p-5 shadow-[var(--shadow-soft)]">
              {/* Price */}
              <div className="text-center py-3 border-b border-[var(--line)]">
                {event.pricing_type === 'free' ? (
                  <div>
                    <FreeBadge />
                    <p className="text-xs text-[var(--ink-700)] mt-1.5">Entrée gratuite</p>
                  </div>
                ) : (
                  <div>
                    <p className="font-display text-[2.25rem] leading-none tabular-nums text-[var(--ink-950)]">
                      {formatPrice(event.price, 'DZD', locale)}
                    </p>
                    {(event.deposit_amount ?? 0) > 0 && (
                      <p className="text-xs text-[var(--ink-700)] mt-1">
                        Acompte: {formatPrice(event.deposit_amount ?? 0, 'DZD', locale)}
                      </p>
                    )}
                    {event.payment_methods?.length > 0 && (
                      <div className="flex flex-wrap gap-1 justify-center mt-3">
                        {event.payment_methods.filter(m => m !== 'free').map(m => (
                          <Badge key={m} variant="default" size="sm">
                            {({ cash: 'Espèces', baridimob: 'BaridiMob', ccp: 'CCP', bank_transfer: 'Virement' } as Record<string, string>)[m] ?? m}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Organizer */}
              {event.organizer && (
                <div className="flex items-center gap-3 border-b border-[var(--line)] pb-4">
                  <Avatar src={event.organizer.avatar_url} name={event.organizer.full_name} size="md" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[var(--ink-950)] truncate">{event.organizer.full_name}</p>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      {event.organizer.is_verified && <VerifiedBadge />}
                      {(event.organizer.organizer_profile?.average_rating ?? 0) > 0 && (
                        <span className="text-xs text-[var(--ink-700)] flex items-center gap-0.5">
                          <Star className="h-3 w-3 fill-[var(--brand)] text-[var(--brand)]" />
                          {event.organizer.organizer_profile?.average_rating?.toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>
                  <FollowButton organizerId={event.organizer_id} organizerName={event.organizer.full_name} />
                  {organizerHref ? (
                    <Link
                      href={organizerHref}
                      className="flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-700)] transition-colors hover:bg-white hover:text-[var(--ink-950)]"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Profil
                    </Link>
                  ) : null}
                </div>
              )}

              {/* Restrictions */}
              <Button variant="outline" fullWidth onClick={downloadCalendar}>
                <Calendar className="h-4 w-4" aria-hidden="true" /> {t('addToCalendar')}
              </Button>
              <div className="space-y-1.5">
                {event.is_women_only && (
                  <p className="text-xs text-[var(--ink-700)] flex items-center gap-1.5"><UserRound className="h-3.5 w-3.5" aria-hidden="true" /> Réservé aux femmes</p>
                )}
                {event.min_age && (
                  <p className="text-xs text-[var(--ink-700)]">Âge minimum: {event.min_age} ans</p>
                )}
                {event.requires_approval && (
                  <p className="text-xs text-[var(--ink-700)] flex items-center gap-1.5"><Hourglass className="h-3.5 w-3.5" aria-hidden="true" /> Approbation requise</p>
                )}
                {event.requires_emergency_contact && (
                  <p className="text-xs text-[var(--ink-700)] flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" aria-hidden="true" /> Contact d&apos;urgence requis</p>
                )}
              </div>

              {joined && user && !hasEnded && !isOwner && (
                <MyBusChecklist key={user.id + event.id} event={event} userId={user.id} />
              )}
              {/* CTA */}
              {!isOwner && (
                <>
                  {joined && hasEnded ? (
                    <div className="rounded-[var(--radius-md)] bg-[var(--bg-muted)] p-3 text-center text-sm text-[var(--ink-700)]">
                      <p>Cette sortie est terminée.</p>
                      {canReview && <a href="#avis" className="mt-2 inline-block font-semibold text-[var(--brand-dark)] underline">Donner votre avis</a>}
                    </div>
                  ) : joined ? (
                    <div className="text-center py-3">
                      <CheckCircle className="w-9 h-9 text-[var(--accent)] mx-auto mb-2" />
                      <p className="text-sm font-semibold text-[var(--accent)]">
                        {registration?.status === 'waitlisted' ? 'Sur liste d’attente' : registration?.status === 'pending' ? t('requestSent') : 'Inscrit'}
                      </p>
                      {!!registration?.companions?.length && (
                        <p className="mt-2 break-words text-sm">Avec vous · {registration.companions.join(', ')}</p>
                      )}
                      {event.pricing_type !== 'free' && registration && ['approved', 'payment_pending'].includes(registration.status) && (
                        <>
                          {paymentDue && <p className="mt-2 text-xs text-[var(--ink-700)]">À régler avant le {deadlineLabel(paymentDue)}</p>}
                          <Link href={`/events/${event.id}/payment`} className="mt-3 inline-block font-semibold text-[var(--brand-dark)] underline">Continuer vers le paiement</Link>
                        </>
                      )}
                    </div>
                  ) : registrationClosed && !canJoin ? (
                    <p className="text-sm text-[var(--ink-700)]">Cette inscription est clôturée. Contactez l’organisateur pour une nouvelle demande.</p>
                  ) : paymentClosed && !hasEnded ? (
                    <p className="rounded-[var(--radius-md)] bg-[var(--bg-muted)] p-3 text-center text-sm text-[var(--ink-700)]">La date limite de paiement est passée. Les inscriptions sont fermées.</p>
                  ) : hasEnded ? (
                    <p className="rounded-[var(--radius-md)] bg-[var(--bg-muted)] p-3 text-center text-sm text-[var(--ink-700)]">Cette sortie est terminée. Les inscriptions sont fermées.</p>
                  ) : isFull && !event.waitlist_enabled ? (
                    <div className="text-center">
                      <Badge variant="danger" size="md">{t('eventFull')}</Badge>
                    </div>
                  ) : (
                    <Button
                      fullWidth
                      size="lg"
                      disabled={registrationLoading}
                      loading={registrationLoading}
                      onClick={startJoin}
                    >
                      {joinLabel}
                    </Button>
                  )}
                </>
              )}
              {isOwner && (
                <Link href={`/dashboard/outings/${event.id}`}>
                  <Button variant="secondary" fullWidth>Gérer mon événement</Button>
                </Link>
              )}
              {!isOwner && registration && <RegistrationActions event={event} registration={registration} ended={hasEnded} onCancel={row => { setRegistration(row); router.refresh() }} />}
            </div>
          </div>
        </div>
      {showBookingBar && <div aria-hidden="true" className="h-20 md:hidden" />}

      {/* Mobile booking bar: sits on top of the bottom navigation */}
      {showBookingBar && (
        <div
          className={`hide-with-keyboard fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 bg-[var(--forest)] text-[var(--forest-ink)] transition-[transform,opacity] duration-200 ease-out md:hidden ${bookingCardVisible ? 'pointer-events-none translate-y-2 opacity-0' : 'translate-y-0 opacity-100'}`}
          aria-hidden={bookingCardVisible}
        >
          <div className="mx-auto flex max-w-lg items-center gap-4 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg leading-tight tabular-nums text-white">{priceLabel}</p>
              <p className="truncate text-xs text-[var(--forest-ink)]/75 first-letter:uppercase">
                {formatDate(event.start_date, locale, 'EEE d MMM · HH:mm')}
                {remaining != null && remaining > 0 ? ` · ${remaining} places` : ''}
              </p>
            </div>
            {needsPayment ? (
              <Link href={`/events/${event.id}/payment`} tabIndex={bookingCardVisible ? -1 : undefined}
                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] px-5 text-sm font-semibold text-[var(--brand-ink)] transition-colors hover:bg-[var(--brand-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-dark)]">
                Payer
              </Link>
            ) : (
              <Button className="min-h-11 shrink-0" disabled={registrationLoading} loading={registrationLoading} onClick={startJoin} tabIndex={bookingCardVisible ? -1 : undefined}>
                {joinLabel}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Join modal */}
      <Modal isOpen={showJoinModal} onClose={() => setShowJoinModal(false)} title={groupTooLarge && event.waitlist_enabled ? 'Rejoindre la liste d’attente' : event.requires_approval ? 'Demander à rejoindre' : 'Confirmer l’inscription'} size="sm">
        <form onSubmit={submitEvent => { submitEvent.preventDefault(); void handleJoin() }} className="space-y-4">
          <dl className="divide-y divide-[var(--line)] rounded-[var(--radius-lg)] border border-[var(--line)] text-sm">
            <div className="flex justify-between gap-4 px-4 py-3"><dt className="text-[var(--ink-700)]">Sortie</dt><dd className="truncate text-end font-semibold">{event.title}</dd></div>
            <div className="flex justify-between gap-4 px-4 py-3"><dt className="text-[var(--ink-700)]">Date</dt><dd className="text-end first-letter:uppercase">{formatDate(event.start_date, locale, 'EEE d MMM · HH:mm')}</dd></div>
            <div className="flex justify-between gap-4 px-4 py-3"><dt className="text-[var(--ink-700)]">Prix</dt><dd className="text-end font-semibold tabular-nums">{priceLabel}</dd></div>
          </dl>
          <p className="text-xs leading-relaxed text-[var(--ink-700)]">
            {groupTooLarge ? (event.waitlist_enabled ? 'Tout le groupe sera sur liste d’attente.' : 'Pas assez de places pour ce groupe.')
              : event.requires_approval ? 'L’organisateur valide chaque demande. Vous recevrez une notification.'
              : event.pricing_type !== 'free' && paymentDue ? `Votre place est réservée. Réglez avant le ${deadlineLabel(paymentDue)} selon les moyens proposés.`
              : event.pricing_type !== 'free' ? 'Votre place est réservée ; le paiement se fait ensuite selon les moyens proposés.'
              : 'Votre place est confirmée immédiatement.'}
          </p>
          {event.requires_emergency_contact && (
            <fieldset className="space-y-3">
              <legend className="mb-2 text-sm font-semibold text-[var(--ink-950)]">Contact d’urgence</legend>
              <Input label="Nom" autoComplete="off" required value={contactName} onChange={e => setContact({ name: e.target.value, phone: contactPhone })} />
              <Input label="Téléphone" type="tel" inputMode="tel" autoComplete="off" required placeholder="05 55 12 34 56" value={contactPhone} onChange={e => setContact({ name: contactName, phone: e.target.value })} />
            </fieldset>
          )}
          <fieldset className="space-y-3" disabled={joining}>
            <legend className="text-sm font-semibold">Votre groupe · {companions.length + 1} avec vous</legend>
            {companions.map((name, i) => (
              <div key={i} className="flex items-end gap-2">
                <div className="flex-1">
                  <Input label={`Nom et prénom · accompagnant ${i + 1}`} required maxLength={80} autoComplete="off" value={name}
                    onChange={e => setCompanions(companions.map((n, j) => i === j ? e.target.value : n))} />
                </div>
                <button type="button" className="p-3 text-sm text-red-700" aria-label={`Retirer l’accompagnant ${i + 1}`}
                  onClick={() => setCompanions(companions.filter((_, j) => i !== j))}>Retirer</button>
              </div>
            ))}
            <Button type="button" variant="outline" fullWidth onClick={() => setCompanions([...companions, ''])}>+ Ajouter un enfant, un ami…</Button>
            <p className="text-xs text-[var(--ink-700)]">Chaque personne compte pour une place. L’inscription et l’annulation concernent tout le groupe.</p>
          </fieldset>
          <Textarea label="Un mot pour l’organisateur (facultatif)" rows={3} maxLength={500} value={joinNote} onChange={e => setJoinNote(e.target.value)} placeholder="Niveau, covoiturage, question…" />
          <div className="flex gap-2 pt-1">
            <Button type="button" variant="outline" fullWidth onClick={() => setShowJoinModal(false)}>Annuler</Button>
            <Button type="submit" fullWidth loading={joining} disabled={contactMissing || companions.some(n => !n.trim()) || (groupTooLarge && !event.waitlist_enabled)}>{groupTooLarge && event.waitlist_enabled ? t('waitlist') : joinLabel}</Button>
          </div>
        </form>
      </Modal>

      {/* Share modal */}
      <Modal isOpen={showShareModal} onClose={() => setShowShareModal(false)} title="Partager l'événement" size="sm">
        <div className="space-y-2">
          {[
            { platform: 'whatsapp', icon: MessageCircle, label: 'WhatsApp' },
            { platform: 'facebook', icon: Share2, label: 'Facebook' },
            { platform: 'copy', icon: Link2, label: 'Copier le lien' },
          ].map(item => (
            <button
              key={item.platform}
              onClick={() => { handleShare(item.platform); setShowShareModal(false) }}
              className="flex items-center gap-3 w-full p-3.5 rounded-[var(--radius-md)] transition-colors hover:bg-[var(--bg-muted)]"
            >
              <item.icon className="h-[18px] w-[18px] text-[var(--ink-500)]" strokeWidth={1.5} aria-hidden="true" />
              <span className="font-semibold text-[var(--ink-800)] text-sm">{item.label}</span>
            </button>
          ))}
        </div>
      </Modal>

      {/* Report modal */}
      <Modal isOpen={showReportModal} onClose={() => setShowReportModal(false)} title="Signaler l'événement" size="sm">
        <div className="space-y-2">
          {['Contenu inapproprié', 'Arnaque ou fraude', 'Événement dangereux', 'Informations incorrectes', 'Autre'].map(reason => (
            <button
              key={reason}
              onClick={() => setReportReason(reason)}
              className={`w-full p-3.5 rounded-[var(--radius-md)] text-start text-sm font-medium transition-colors ${
                reportReason === reason
                  ? 'bg-[var(--danger-soft)] border border-[var(--danger)]/20 text-[var(--danger)]'
                  : 'hover:bg-[var(--bg-muted)] border border-[var(--line)] text-[var(--ink-800)]'
              }`}
            >
              {reason}
            </button>
          ))}
          <Button fullWidth variant="danger" onClick={handleReport} disabled={!reportReason} className="mt-2">
            Envoyer le signalement
          </Button>
        </div>
      </Modal>
    </div>
  )
}
