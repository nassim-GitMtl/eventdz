'use client'

import { useState } from 'react'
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
import { joinEvent, saveEvent, unsaveEvent, reportEvent } from '@/services/events'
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

  const images = event.images ?? []
  const coverImage = images.find(i => i.is_cover) ?? images[0]
  const remaining = event.max_participants != null
    ? event.max_participants - event.current_participants
    : null
  const isFull = remaining != null && remaining <= 0
  const isOwner = user?.id === event.organizer_id
  const eventUrl = typeof window !== 'undefined' ? window.location.href : ''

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
    if (platform === 'whatsapp') window.open(getWhatsAppShareUrl(event, eventUrl.split('/events')[0]))
    if (platform === 'facebook') window.open(getFacebookShareUrl(eventUrl))
    if (platform === 'copy') {
      navigator.clipboard.writeText(eventUrl)
      toast.success('Lien copié !')
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      {/* Back button */}
      <div className="px-4 pt-4">
        <Link href="/explore" className="inline-flex items-center gap-1 text-gray-500 hover:text-gray-700 text-sm">
          <ChevronLeft className="w-4 h-4" />
          Retour aux événements
        </Link>
      </div>

      {/* Image carousel */}
      <div className="relative h-64 sm:h-96 bg-gradient-to-br from-orange-100 to-orange-200 mt-3 sm:mx-4 sm:rounded-2xl overflow-hidden">
        {coverImage ? (
          <Image
            src={images[currentImageIndex]?.url ?? coverImage.url}
            alt={event.title}
            fill
            className="object-cover"
            priority
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-6xl">
            {event.category?.icon ?? '🎉'}
          </div>
        )}
        {images.length > 1 && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
            {images.map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrentImageIndex(i)}
                className={`w-2 h-2 rounded-full transition-all ${i === currentImageIndex ? 'bg-white w-5' : 'bg-white/60'}`}
              />
            ))}
          </div>
        )}
        {/* Action buttons */}
        <div className="absolute top-3 right-3 flex gap-2">
          <button
            onClick={handleSave}
            className="w-9 h-9 bg-white/90 backdrop-blur-sm rounded-full flex items-center justify-center shadow-sm"
          >
            <Heart className={`w-4 h-4 ${saved ? 'fill-red-500 text-red-500' : 'text-gray-600'}`} />
          </button>
          <button
            onClick={() => setShowShareModal(true)}
            className="w-9 h-9 bg-white/90 backdrop-blur-sm rounded-full flex items-center justify-center shadow-sm"
          >
            <Share2 className="w-4 h-4 text-gray-600" />
          </button>
        </div>
        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1">
          {event.is_featured && <FeaturedBadge />}
          {event.is_women_only && <WomenOnlyBadge />}
          {event.is_family_friendly && <FamilyBadge />}
        </div>
      </div>

      {/* Main content */}
      <div className="px-4 py-6 grid md:grid-cols-3 gap-6">
        {/* Left: event info */}
        <div className="md:col-span-2 space-y-6">
          {/* Title & category */}
          <div>
            <div className="flex items-start justify-between gap-3 mb-2">
              <h1 className="text-2xl font-bold text-gray-900 leading-tight">{event.title}</h1>
              <button
                onClick={() => setShowReportModal(true)}
                className="p-2 text-gray-400 hover:text-red-400 flex-shrink-0"
                title="Signaler"
              >
                <Flag className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {event.category && (
                <Badge variant="default" size="md">
                  {event.category.icon} {event.category.name_fr}
                </Badge>
              )}
              {event.pricing_type === 'free' && <FreeBadge />}
            </div>
          </div>

          {/* Key info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-center gap-3 bg-orange-50 rounded-xl p-3">
              <Calendar className="w-5 h-5 text-orange-500 flex-shrink-0" />
              <div>
                <p className="text-xs text-orange-600 font-medium">Date de début</p>
                <p className="text-sm font-semibold text-gray-900">
                  {formatDate(event.start_date, locale, 'EEEE d MMMM yyyy')}
                </p>
                <p className="text-xs text-gray-500">{formatDate(event.start_date, locale, 'HH:mm')}</p>
              </div>
            </div>
            {(event.wilaya || event.city || event.address) && (
              <div className="flex items-center gap-3 bg-blue-50 rounded-xl p-3">
                <MapPin className="w-5 h-5 text-blue-500 flex-shrink-0" />
                <div>
                  <p className="text-xs text-blue-600 font-medium">Lieu</p>
                  <p className="text-sm font-semibold text-gray-900">
                    {event.city?.name_fr ?? event.wilaya?.name_fr}
                  </p>
                  {event.address && <p className="text-xs text-gray-500 truncate">{event.address}</p>}
                </div>
              </div>
            )}
            {remaining != null && (
              <div className="flex items-center gap-3 bg-green-50 rounded-xl p-3">
                <Users className="w-5 h-5 text-green-500 flex-shrink-0" />
                <div>
                  <p className="text-xs text-green-600 font-medium">Capacité</p>
                  <p className="text-sm font-semibold text-gray-900">
                    {event.current_participants}/{event.max_participants} participants
                  </p>
                  <p className="text-xs text-gray-500">{remaining > 0 ? `${remaining} places restantes` : 'Complet'}</p>
                </div>
              </div>
            )}
            {event.is_online && (
              <div className="flex items-center gap-3 bg-purple-50 rounded-xl p-3">
                <span className="text-xl">🌐</span>
                <div>
                  <p className="text-xs text-purple-600 font-medium">Format</p>
                  <p className="text-sm font-semibold text-gray-900">Événement en ligne</p>
                </div>
              </div>
            )}
          </div>

          {/* Description */}
          {event.description && (
            <div>
              <h2 className="font-bold text-gray-900 mb-3">Description</h2>
              <p className="text-gray-600 text-sm leading-relaxed whitespace-pre-wrap">{event.description}</p>
            </div>
          )}

          {/* Agenda */}
          {event.agenda && event.agenda.length > 0 && (
            <div>
              <h2 className="font-bold text-gray-900 mb-3">Programme</h2>
              <div className="space-y-2">
                {event.agenda.map(item => (
                  <div key={item.id} className="flex gap-3 p-3 bg-gray-50 rounded-xl">
                    <div className="flex items-center gap-1 text-xs text-orange-500 font-medium w-16 flex-shrink-0">
                      <Clock className="w-3 h-3" />
                      {item.start_time}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{item.title}</p>
                      {item.description && <p className="text-xs text-gray-500 mt-0.5">{item.description}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* What's included / What to bring */}
          <div className="grid sm:grid-cols-2 gap-4">
            {event.what_is_included && (
              <div>
                <h3 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-500" /> Ce qui est inclus
                </h3>
                <p className="text-sm text-gray-600 whitespace-pre-wrap">{event.what_is_included}</p>
              </div>
            )}
            {event.what_to_bring && (
              <div>
                <h3 className="font-semibold text-gray-900 mb-2">🎒 Quoi apporter</h3>
                <p className="text-sm text-gray-600 whitespace-pre-wrap">{event.what_to_bring}</p>
              </div>
            )}
          </div>

          {/* Rules */}
          {event.rules && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <h3 className="font-semibold text-amber-800 mb-2">📋 Règles</h3>
              <p className="text-sm text-amber-700 whitespace-pre-wrap">{event.rules}</p>
            </div>
          )}

          {/* Safety notes */}
          {event.safety_notes && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4">
              <h3 className="font-semibold text-red-700 mb-2">⚠️ Notes de sécurité</h3>
              <p className="text-sm text-red-600 whitespace-pre-wrap">{event.safety_notes}</p>
            </div>
          )}

          {/* Cancellation policy */}
          {event.cancellation_policy && (
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">❌ Politique d&apos;annulation</h3>
              <p className="text-sm text-gray-600">{event.cancellation_policy}</p>
            </div>
          )}

          {/* Maps link */}
          {event.maps_link && (
            <a
              href={event.maps_link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-blue-600 hover:text-blue-700 text-sm font-medium"
            >
              <ExternalLink className="w-4 h-4" />
              Voir sur Google Maps
            </a>
          )}
        </div>

        {/* Right: join card */}
        <div className="md:col-span-1">
          <div className="sticky top-20 bg-white rounded-2xl border border-gray-100 shadow-md p-5 space-y-4">
            {/* Price */}
            <div className="text-center py-2">
              {event.pricing_type === 'free' ? (
                <div>
                  <FreeBadge />
                  <p className="text-sm text-gray-500 mt-1">Entrée gratuite</p>
                </div>
              ) : (
                <div>
                  <p className="text-2xl font-bold text-gray-900">
                    {formatPrice(event.price, 'DZD', locale)}
                  </p>
                  {(event.deposit_amount ?? 0) > 0 && (
                    <p className="text-xs text-gray-500">
                      Acompte: {formatPrice(event.deposit_amount ?? 0, 'DZD', locale)}
                    </p>
                  )}
                  {event.payment_methods?.length > 0 && (
                    <div className="flex flex-wrap gap-1 justify-center mt-2">
                      {event.payment_methods.map(m => (
                        <Badge key={m} variant="default">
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
              <Link href={`/profile/${event.organizer.username}`} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors">
                <Avatar src={event.organizer.avatar_url} name={event.organizer.full_name} size="md" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{event.organizer.full_name}</p>
                  <div className="flex items-center gap-1 mt-0.5">
                    {event.organizer.is_verified && <VerifiedBadge />}
                    {(event.organizer.organizer_profile?.average_rating ?? 0) > 0 && (
                      <span className="text-xs text-gray-500 flex items-center gap-0.5">
                        <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                        {event.organizer.organizer_profile?.average_rating?.toFixed(1)}
                      </span>
                    )}
                  </div>
                </div>
                <MessageSquare className="w-4 h-4 text-gray-400" />
              </Link>
            )}

            {/* Restrictions */}
            <div className="space-y-1">
              {event.is_women_only && (
                <p className="text-xs text-pink-600 flex items-center gap-1">👩 Réservé aux femmes</p>
              )}
              {event.min_age && (
                <p className="text-xs text-gray-500">Âge minimum: {event.min_age} ans</p>
              )}
              {event.requires_approval && (
                <p className="text-xs text-amber-600 flex items-center gap-1">⏳ Approbation requise</p>
              )}
              {event.requires_emergency_contact && (
                <p className="text-xs text-gray-500 flex items-center gap-1">📞 Contact d&apos;urgence requis</p>
              )}
            </div>

            {/* CTA */}
            {!isOwner && (
              <>
                {joined ? (
                  <div className="text-center py-2">
                    <CheckCircle className="w-8 h-8 text-green-500 mx-auto mb-1" />
                    <p className="text-sm font-medium text-green-700">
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

      {/* Join confirmation modal */}
      <ConfirmModal
        isOpen={showJoinModal}
        onClose={() => setShowJoinModal(false)}
        onConfirm={handleJoin}
        title={event.requires_approval ? "Envoyer une demande" : "Confirmer l'inscription"}
        message={event.pricing_type !== 'free'
          ? `Prix: ${formatPrice(event.price, 'DZD', locale)}. Vous devrez ensuite effectuer le paiement.`
          : `Vous allez rejoindre "${event.title}".`
        }
        confirmLabel={event.requires_approval ? "Envoyer la demande" : "Confirmer"}
        loading={joining}
      />

      {/* Share modal */}
      <Modal isOpen={showShareModal} onClose={() => setShowShareModal(false)} title="Partager l'événement" size="sm">
        <div className="space-y-3">
          <button
            onClick={() => { handleShare('whatsapp'); setShowShareModal(false) }}
            className="flex items-center gap-3 w-full p-3 rounded-xl hover:bg-green-50 transition-colors"
          >
            <span className="text-2xl">💬</span>
            <span className="font-medium text-gray-700">WhatsApp</span>
          </button>
          <button
            onClick={() => { handleShare('facebook'); setShowShareModal(false) }}
            className="flex items-center gap-3 w-full p-3 rounded-xl hover:bg-blue-50 transition-colors"
          >
            <span className="text-2xl">📘</span>
            <span className="font-medium text-gray-700">Facebook</span>
          </button>
          <button
            onClick={() => { handleShare('copy'); setShowShareModal(false) }}
            className="flex items-center gap-3 w-full p-3 rounded-xl hover:bg-gray-50 transition-colors"
          >
            <span className="text-2xl">🔗</span>
            <span className="font-medium text-gray-700">Copier le lien</span>
          </button>
        </div>
      </Modal>

      {/* Report modal */}
      <Modal isOpen={showReportModal} onClose={() => setShowReportModal(false)} title="Signaler l'événement" size="sm">
        <div className="space-y-3">
          {['Contenu inapproprié', 'Arnaque ou fraude', 'Événement dangereux', 'Informations incorrectes', 'Autre'].map(reason => (
            <button
              key={reason}
              onClick={() => setReportReason(reason)}
              className={`w-full p-3 rounded-xl text-left text-sm transition-colors ${
                reportReason === reason ? 'bg-red-50 border-red-300 border text-red-700' : 'hover:bg-gray-50 border border-gray-100'
              }`}
            >
              {reason}
            </button>
          ))}
          <Button
            fullWidth
            variant="danger"
            onClick={handleReport}
            disabled={!reportReason}
          >
            Envoyer le signalement
          </Button>
        </div>
      </Modal>
    </div>
  )
}
