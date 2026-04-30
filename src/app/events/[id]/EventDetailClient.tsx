'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import {
  Calendar, MapPin, Users, Share2, Heart, Flag,
  CheckCircle, Clock, ChevronLeft, ExternalLink,
  MessageSquare, Star
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge, VerifiedBadge, WomenOnlyBadge, FamilyBadge, FreeBadge, FeaturedBadge } from '@/components/ui/Badge'
import { Avatar } from '@/components/ui/Avatar'
import { Modal, ConfirmModal } from '@/components/ui/Modal'
import { useAuth } from '@/hooks/useAuth'
import { useLocale } from '@/hooks/useLocale'
import { joinEvent, saveEvent, unsaveEvent, reportEvent, isEventSaved } from '@/services/events'
import { formatDate, formatPrice, getWhatsAppShareUrl, getFacebookShareUrl } from '@/lib/utils'
import toast from 'react-hot-toast'
import type { Event } from '@/types'

interface Props {
  event: Event
}

export function EventDetailClient({ event }: Props) {
  const { user, profile } = useAuth()
  const { t, locale } = useLocale()

  const [saved, setSaved] = useState(false)
  const [joining, setJoining] = useState(false)
  const [joined, setJoined] = useState(false)
  const [showJoinModal, setShowJoinModal] = useState(false)
  const [showShareModal, setShowShareModal] = useState(false)
  const [showReportModal, setShowReportModal] = useState(false)
  const [reportReason, setReportReason] = useState('')
  const [currentImageIndex, setCurrentImageIndex] = useState(0)

  useEffect(() => {
    if (!user) return
    isEventSaved(event.id, user.id).then(setSaved)
  }, [event.id, user])

  const images = event.images ?? []
  const coverImage = images.find(i => i.is_cover) ?? images[0]
  const remaining = event.max_participants != null
    ? event.max_participants - event.current_participants
    : null
  const isFull = remaining != null && remaining <= 0
  const isOwner = user?.id === event.organizer_id
  const organizerHref = event.organizer?.username ? `/profile/${event.organizer.username}` : null
  const categoryLabel = event.category?.[`name_${locale}` as 'name_fr' | 'name_ar' | 'name_en'] ?? event.category?.name_fr
  const locationLabel = event.city?.name_fr ?? event.wilaya?.name_fr ?? 'Algérie'

  const handleSave = async () => {
    if (!user) { toast.error(t('loginRequired')); return }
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
    }
  }

  const handleJoin = async () => {
    if (!user) { toast.error(t('loginRequired')); return }
    setJoining(true)
    try {
      await joinEvent(event.id, user.id, {
        emergencyContactName: profile?.emergency_contact_name ?? undefined,
        emergencyContactPhone: profile?.emergency_contact_phone ?? undefined,
      })
      setJoined(true)
      setShowJoinModal(false)
      toast.success(event.requires_approval ? t('requestSent') : '🎉 ' + t('join') + ' !')
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('somethingWentWrong')
      if (msg === 'Already joined') toast.error('Vous avez déjà rejoint cet événement')
      else if (msg === 'Event is full') toast.error(t('eventFull'))
      else toast.error(msg)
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

  const handleShare = (platform: string) => {
    const currentUrl = window.location.href
    if (platform === 'whatsapp') window.open(getWhatsAppShareUrl(event, currentUrl.split('/events')[0]))
    if (platform === 'facebook') window.open(getFacebookShareUrl(currentUrl))
    if (platform === 'copy') {
      navigator.clipboard.writeText(currentUrl)
      toast.success('Lien copié !')
    }
  }

  return (
    <div className="app-page">
      <div className="app-frame px-4 py-5 sm:px-5 md:px-6 md:py-6">
      {/* Back button */}
      <Link
        href="/explore"
        className="mb-5 inline-flex items-center gap-2 rounded-full border border-[rgba(140,108,76,0.12)] bg-white/72 px-4 py-2 text-sm font-medium text-[var(--ink-700)] shadow-[0_16px_32px_rgba(84,58,31,0.08)] transition-colors hover:text-[var(--ink-950)]"
      >
        <ChevronLeft className="w-4 h-4" />
        Retour aux événements
      </Link>

      <div className="overflow-hidden rounded-[32px] border border-[rgba(140,108,76,0.14)] bg-[rgba(255,252,247,0.96)] shadow-[0_28px_64px_rgba(69,49,27,0.1)]">
        {/* Hero image */}
        <div className="relative h-[18rem] overflow-hidden bg-gradient-to-br from-[rgba(243,226,205,0.9)] via-[rgba(241,232,218,0.95)] to-[rgba(225,244,240,0.7)] sm:h-[28rem]">
          {coverImage ? (
            <Image
              src={images[currentImageIndex]?.url ?? coverImage.url}
              alt={event.title}
              fill
              sizes="(max-width: 639px) 100vw, 1200px"
              className="object-cover"
              priority
            />
          ) : (
            <>
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.82),transparent_38%),radial-gradient(circle_at_bottom_right,rgba(216,109,56,0.18),transparent_30%)]" />
              <div className="absolute -left-12 top-10 h-40 w-40 rounded-full bg-white/45 blur-3xl" />
              <div className="absolute bottom-0 right-0 h-48 w-48 rounded-full bg-[rgba(216,109,56,0.24)] blur-3xl" />
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-[28px] border border-white/45 bg-white/55 text-5xl shadow-[0_20px_50px_rgba(94,63,36,0.12)] backdrop-blur-md">
                  {event.category?.icon ?? '🎉'}
                </div>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[rgba(84,58,31,0.52)]">
                    {categoryLabel ?? 'EventDZ'}
                  </p>
                  <p className="mx-auto max-w-md text-sm leading-relaxed text-[rgba(46,37,24,0.74)]">
                    Une sortie pensée pour {locationLabel}, avec tous les détails utiles réunis au même endroit.
                  </p>
                </div>
              </div>
            </>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />

          {/* Dot indicators */}
          {images.length > 1 && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5">
              {images.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentImageIndex(i)}
                  className={`h-1.5 rounded-full transition-all ${i === currentImageIndex ? 'bg-white w-6' : 'bg-white/50 w-1.5'}`}
                />
              ))}
            </div>
          )}

          {/* Top overlays */}
          <div className="absolute top-4 left-4 flex flex-wrap gap-1.5">
            {event.is_featured && <FeaturedBadge />}
            {event.is_women_only && <WomenOnlyBadge />}
            {event.is_family_friendly && <FamilyBadge />}
          </div>
          <div className="absolute top-4 right-4 flex gap-2">
            <button
              onClick={handleSave}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/30 backdrop-blur-sm transition-colors hover:bg-black/50"
            >
              <Heart className={`w-4 h-4 ${saved ? 'fill-red-400 text-red-400' : 'text-white/80'}`} />
            </button>
            <button
              onClick={() => setShowShareModal(true)}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/30 backdrop-blur-sm transition-colors hover:bg-black/50"
            >
              <Share2 className="w-4 h-4 text-white/80" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="px-5 py-6 md:px-8 grid md:grid-cols-3 gap-6">
          {/* Left: event info */}
          <div className="md:col-span-2 space-y-6">
            {/* Title */}
            <div>
              <div className="flex items-start justify-between gap-3 mb-3">
                <h1 className="font-display text-[2rem] leading-tight text-[var(--ink-950)]">{event.title}</h1>
                <button
                  onClick={() => setShowReportModal(true)}
                  className="p-2 rounded-xl text-[var(--ink-500)] hover:text-[#bf442d] hover:bg-[rgba(252,228,223,0.5)] transition-colors flex-shrink-0"
                  title="Signaler"
                >
                  <Flag className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {event.category && (
                  <Badge variant="default" size="md">
                    {event.category.icon}{' '}
                    {event.category[`name_${locale}` as 'name_fr' | 'name_ar' | 'name_en'] ?? event.category.name_fr}
                  </Badge>
                )}
                {event.pricing_type === 'free' && <FreeBadge />}
              </div>
            </div>

            {/* Key info grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center gap-3 rounded-[20px] bg-[rgba(247,210,176,0.25)] border border-[rgba(216,109,56,0.12)] p-4">
                <div className="w-10 h-10 rounded-[14px] bg-[rgba(216,109,56,0.12)] flex items-center justify-center flex-shrink-0">
                  <Calendar className="w-5 h-5 text-[var(--brand)]" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--brand)]">Date</p>
                  <p className="text-sm font-bold text-[var(--ink-950)]">
                    {formatDate(event.start_date, locale, 'EEEE d MMMM yyyy')}
                  </p>
                  <p className="text-xs text-[var(--ink-700)]">{formatDate(event.start_date, locale, 'HH:mm')}</p>
                </div>
              </div>

              {(event.wilaya || event.city || event.address) && (
                <div className="flex items-center gap-3 rounded-[20px] bg-[rgba(215,238,232,0.3)] border border-[rgba(27,123,115,0.12)] p-4">
                  <div className="w-10 h-10 rounded-[14px] bg-[rgba(27,123,115,0.1)] flex items-center justify-center flex-shrink-0">
                    <MapPin className="w-5 h-5 text-[var(--accent)]" />
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">Lieu</p>
                    <p className="text-sm font-bold text-[var(--ink-950)]">
                      {event.city?.name_fr ?? event.wilaya?.name_fr}
                    </p>
                    {event.address && <p className="text-xs text-[var(--ink-700)] truncate">{event.address}</p>}
                  </div>
                </div>
              )}

              {remaining != null && (
                <div className="flex items-center gap-3 rounded-[20px] bg-[rgba(215,238,232,0.3)] border border-[rgba(27,123,115,0.12)] p-4">
                  <div className="w-10 h-10 rounded-[14px] bg-[rgba(27,123,115,0.1)] flex items-center justify-center flex-shrink-0">
                    <Users className="w-5 h-5 text-[var(--accent)]" />
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">Participants</p>
                    <p className="text-sm font-bold text-[var(--ink-950)]">
                      {event.current_participants}/{event.max_participants}
                    </p>
                    <p className="text-xs text-[var(--ink-700)]">{remaining > 0 ? `${remaining} places restantes` : 'Complet'}</p>
                  </div>
                </div>
              )}

              {event.is_online && (
                <div className="flex items-center gap-3 rounded-[20px] bg-[rgba(224,237,247,0.4)] border border-[rgba(49,111,156,0.12)] p-4">
                  <div className="w-10 h-10 rounded-[14px] bg-[rgba(49,111,156,0.1)] flex items-center justify-center flex-shrink-0 text-lg">
                    🌐
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2e6385]">Format</p>
                    <p className="text-sm font-bold text-[var(--ink-950)]">Événement en ligne</p>
                  </div>
                </div>
              )}
            </div>

            {/* Description */}
            {event.description && (
              <div>
                <h2 className="font-display text-[1.4rem] leading-none text-[var(--ink-950)] mb-3">Description</h2>
                <p className="text-[var(--ink-700)] text-sm leading-relaxed whitespace-pre-wrap">{event.description}</p>
              </div>
            )}

            {/* Agenda */}
            {event.agenda && event.agenda.length > 0 && (
              <div>
                <h2 className="font-display text-[1.4rem] leading-none text-[var(--ink-950)] mb-3">Programme</h2>
                <div className="space-y-2">
                  {event.agenda.map(item => (
                    <div key={item.id} className="flex gap-3 p-4 rounded-[18px] bg-white/80 border border-[var(--line)]">
                      <div className="flex items-center gap-1 text-xs text-[var(--brand)] font-semibold w-16 flex-shrink-0">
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
                <div className="rounded-[20px] bg-[rgba(215,238,232,0.4)] border border-[rgba(27,123,115,0.12)] p-4">
                  <h3 className="font-semibold text-[var(--ink-950)] mb-2 flex items-center gap-2 text-sm">
                    <CheckCircle className="w-4 h-4 text-[var(--accent)]" /> Ce qui est inclus
                  </h3>
                  <p className="text-sm text-[var(--ink-700)] whitespace-pre-wrap">{event.what_is_included}</p>
                </div>
              )}
              {event.what_to_bring && (
                <div className="rounded-[20px] bg-[rgba(247,223,202,0.35)] border border-[rgba(216,109,56,0.12)] p-4">
                  <h3 className="font-semibold text-[var(--ink-950)] mb-2 text-sm">🎒 Quoi apporter</h3>
                  <p className="text-sm text-[var(--ink-700)] whitespace-pre-wrap">{event.what_to_bring}</p>
                </div>
              )}
            </div>

            {/* Rules */}
            {event.rules && (
              <div className="rounded-[20px] bg-[rgba(247,223,202,0.4)] border border-[rgba(216,109,56,0.16)] p-4">
                <h3 className="font-semibold text-[var(--brand-dark)] mb-2 text-sm">📋 Règles</h3>
                <p className="text-sm text-[var(--ink-800)] whitespace-pre-wrap">{event.rules}</p>
              </div>
            )}

            {/* Safety notes */}
            {event.safety_notes && (
              <div className="rounded-[20px] bg-[rgba(252,228,223,0.5)] border border-[rgba(216,89,63,0.16)] p-4">
                <h3 className="font-semibold text-[#bf442d] mb-2 text-sm">⚠️ Notes de sécurité</h3>
                <p className="text-sm text-[var(--ink-800)] whitespace-pre-wrap">{event.safety_notes}</p>
              </div>
            )}

            {/* Cancellation policy */}
            {event.cancellation_policy && (
              <div>
                <h3 className="font-semibold text-[var(--ink-950)] mb-2 text-sm">❌ Politique d&apos;annulation</h3>
                <p className="text-sm text-[var(--ink-700)]">{event.cancellation_policy}</p>
              </div>
            )}

            {/* Maps link */}
            {event.maps_link && (
              <a
                href={event.maps_link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-[var(--accent)] hover:text-[var(--brand-dark)] text-sm font-semibold transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                Voir sur Google Maps
              </a>
            )}
          </div>

          {/* Right: join card */}
          <div className="md:col-span-1">
            <div className="sticky top-24 rounded-[28px] border border-[rgba(140,108,76,0.14)] bg-[rgba(255,248,241,0.94)] p-5 shadow-[0_22px_44px_rgba(83,57,31,0.1)] backdrop-blur-md space-y-4">
              {/* Price */}
              <div className="text-center py-3 border-b border-[var(--line)]">
                {event.pricing_type === 'free' ? (
                  <div>
                    <FreeBadge />
                    <p className="text-xs text-[var(--ink-700)] mt-1.5">Entrée gratuite</p>
                  </div>
                ) : (
                  <div>
                    <p className="font-display text-[2.2rem] leading-none text-[var(--ink-950)]">
                      {formatPrice(event.price, 'DZD', locale)}
                    </p>
                    {(event.deposit_amount ?? 0) > 0 && (
                      <p className="text-xs text-[var(--ink-700)] mt-1">
                        Acompte: {formatPrice(event.deposit_amount ?? 0, 'DZD', locale)}
                      </p>
                    )}
                    {event.payment_methods?.length > 0 && (
                      <div className="flex flex-wrap gap-1 justify-center mt-3">
                        {event.payment_methods.map(m => (
                          <Badge key={m} variant="default" size="sm">
                            {m === 'cash' ? '💵 Espèces' : m === 'baridimob' ? '📱 BaridiMob' : m === 'ccp' ? '🏦 CCP' : m}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Organizer */}
              {event.organizer && (
                <div className="flex items-center gap-3 rounded-[18px] bg-[rgba(255,255,255,0.7)] border border-[var(--line)] p-3">
                  <Avatar src={event.organizer.avatar_url} name={event.organizer.full_name} size="md" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[var(--ink-950)] truncate">{event.organizer.full_name}</p>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      {event.organizer.is_verified && <VerifiedBadge />}
                      {(event.organizer.organizer_profile?.average_rating ?? 0) > 0 && (
                        <span className="text-xs text-[var(--ink-700)] flex items-center gap-0.5">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          {event.organizer.organizer_profile?.average_rating?.toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>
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
              <div className="space-y-1.5">
                {event.is_women_only && (
                  <p className="text-xs text-[#b84e73] flex items-center gap-1.5">👩 Réservé aux femmes</p>
                )}
                {event.min_age && (
                  <p className="text-xs text-[var(--ink-700)]">Âge minimum: {event.min_age} ans</p>
                )}
                {event.requires_approval && (
                  <p className="text-xs text-[#8a5628] flex items-center gap-1.5">⏳ Approbation requise</p>
                )}
                {event.requires_emergency_contact && (
                  <p className="text-xs text-[var(--ink-700)] flex items-center gap-1.5">📞 Contact d&apos;urgence requis</p>
                )}
              </div>

              {/* CTA */}
              {!isOwner && (
                <>
                  {joined ? (
                    <div className="text-center py-3">
                      <CheckCircle className="w-9 h-9 text-[var(--accent)] mx-auto mb-2" />
                      <p className="text-sm font-semibold text-[var(--accent)]">
                        {event.requires_approval ? t('requestSent') : 'Inscrit !'}
                      </p>
                    </div>
                  ) : isFull && !event.waitlist_enabled ? (
                    <div className="text-center">
                      <Badge variant="danger" size="md">{t('eventFull')}</Badge>
                    </div>
                  ) : (
                    <Button
                      fullWidth
                      size="lg"
                      onClick={() => user ? setShowJoinModal(true) : toast.error(t('loginRequired'))}
                    >
                      {isFull ? t('waitlist') : event.requires_approval ? t('requestToJoin') : t('joinEvent')}
                    </Button>
                  )}
                </>
              )}
              {isOwner && (
                <Link href={`/dashboard?event=${event.id}`}>
                  <Button variant="secondary" fullWidth>Gérer mon événement</Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
      </div>

      {/* Join confirmation modal */}
      <ConfirmModal
        isOpen={showJoinModal}
        onClose={() => setShowJoinModal(false)}
        onConfirm={handleJoin}
        title={event.requires_approval ? 'Envoyer une demande' : "Confirmer l'inscription"}
        message={event.pricing_type !== 'free'
          ? `Prix: ${formatPrice(event.price, 'DZD', locale)}. Vous devrez ensuite effectuer le paiement.`
          : `Vous allez rejoindre "${event.title}".`
        }
        confirmLabel={event.requires_approval ? 'Envoyer la demande' : 'Confirmer'}
        loading={joining}
      />

      {/* Share modal */}
      <Modal isOpen={showShareModal} onClose={() => setShowShareModal(false)} title="Partager l'événement" size="sm">
        <div className="space-y-2">
          {[
            { platform: 'whatsapp', icon: '💬', label: 'WhatsApp', hover: 'hover:bg-[rgba(37,211,102,0.08)]' },
            { platform: 'facebook', icon: '📘', label: 'Facebook', hover: 'hover:bg-[rgba(24,119,242,0.08)]' },
            { platform: 'copy', icon: '🔗', label: 'Copier le lien', hover: 'hover:bg-[var(--bg-muted)]' },
          ].map(item => (
            <button
              key={item.platform}
              onClick={() => { handleShare(item.platform); setShowShareModal(false) }}
              className={`flex items-center gap-3 w-full p-3.5 rounded-[18px] transition-colors ${item.hover}`}
            >
              <span className="text-2xl">{item.icon}</span>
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
              className={`w-full p-3.5 rounded-[18px] text-left text-sm font-medium transition-colors ${
                reportReason === reason
                  ? 'bg-[rgba(252,228,223,0.8)] border border-[rgba(216,89,63,0.2)] text-[#bf442d]'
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
