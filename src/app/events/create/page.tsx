'use client'

import { Suspense, useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronRight, ChevronLeft, Check } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useLocale } from '@/hooks/useLocale'
import { createEvent, updateEvent } from '@/services/events'
import { createSupabaseClient } from '@/lib/supabase'
import { Button } from '@/components/ui/Button'
import { Step1BasicInfo } from '@/components/forms/event/Step1BasicInfo'
import { Step2DateTime } from '@/components/forms/event/Step2DateTime'
import { Step3Location } from '@/components/forms/event/Step3Location'
import { Step4Tickets } from '@/components/forms/event/Step4Tickets'
import { Step5Safety } from '@/components/forms/event/Step5Safety'
import { Step6Publish } from '@/components/forms/event/Step6Publish'
import { cn } from '@/lib/utils'
import toast from 'react-hot-toast'
import type { CreateEventFormData, Language, PricingType, PaymentMethod, Gender } from '@/types'
import { uploadFile } from '@/lib/supabase'
import { eventMediaErrors, socialLink } from '@/lib/event-media'

const STEPS = [
  { label: 'Infos', icon: '📝' },
  { label: 'Date', icon: '📅' },
  { label: 'Lieu', icon: '📍' },
  { label: 'Tickets', icon: '🎟' },
  { label: 'Sécurité', icon: '🛡' },
  { label: 'Publier', icon: '🚀' },
]

const defaultFormData: CreateEventFormData = {
  title: '',
  category_id: 1,
  description: '',
  images: [],
  existing_images: [],
  social_links: [],
  is_public: true,
  language: 'fr',
  start_date: '',
  end_date: '',
  is_recurring: false,
  recurrence_rule: '',
  agenda: [],
  wilaya_id: null,
  city_id: null,
  address: '',
  meeting_point: '',
  maps_link: '',
  is_online: false,
  online_link: '',
  pricing_type: 'free',
  price: 0,
  deposit_amount: 0,
  payment_methods: ['free'],
  payment_instructions: '',
  max_participants: null,
  waitlist_enabled: false,
  min_age: null,
  max_age: null,
  gender_restriction: 'any',
  is_family_friendly: false,
  is_women_only: false,
  requires_approval: false,
  requires_emergency_contact: false,
  what_to_bring: '',
  rules: '',
  cancellation_policy: '',
  safety_notes: '',
  what_is_included: '',
}

function CreateEventContent() {
  const { user, profile } = useAuth()
  const { t } = useLocale()
  const router = useRouter()
  const searchParams = useSearchParams()
  const editId = searchParams?.get('edit') ?? null

  const [step, setStep] = useState(0)
  const [formData, setFormData] = useState<CreateEventFormData>(defaultFormData)
  const [editEventId, setEditEventId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadingEdit, setLoadingEdit] = useState(!!editId)
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Load existing event data when editing a draft
  useEffect(() => {
    if (!editId || !user) return
    const supabase = createSupabaseClient()
    setLoadingEdit(true)
    ;(async () => {
      try {
        const { data, error } = await supabase
          .from('events')
          .select('*, images:event_images(*), agenda:event_agenda_items(*)')
          .eq('id', editId)
          .eq('organizer_id', user.id)
          .single()
        if (error || !data) { toast.error('Événement introuvable'); return }
        // Cast to any to avoid stale generated-type mismatches
        const d = data as unknown as Record<string, unknown>
        const agendaRaw = (d.agenda as Record<string, unknown>[] | null) ?? []
        setEditEventId(d.id as string)
        setFormData({
          title: (d.title as string) ?? '',
          category_id: (d.category_id as number) ?? 1,
          description: (d.description as string) ?? '',
          images: [],
          existing_images: (d.images as CreateEventFormData['existing_images']) ?? [],
          social_links: (d.social_links as string[]) ?? [],
          is_public: (d.is_public as boolean) ?? true,
          language: ((d.language as string) ?? 'fr') as Language,
          start_date: (d.start_date as string) ?? '',
          end_date: (d.end_date as string) ?? '',
          is_recurring: (d.is_recurring as boolean) ?? false,
          recurrence_rule: (d.recurrence_rule as string) ?? '',
          agenda: agendaRaw.map((a, i) => ({
            time: (a.start_time as string) ?? '',
            title: (a.title as string) ?? '',
            description: (a.description as string) ?? '',
            order_index: (a.order_index as number) ?? i,
          })),
          wilaya_id: (d.wilaya_id as number | null) ?? null,
          city_id: (d.city_id as number | null) ?? null,
          address: (d.address as string) ?? '',
          meeting_point: (d.meeting_point as string) ?? '',
          maps_link: (d.maps_link as string) ?? '',
          is_online: (d.is_online as boolean) ?? false,
          online_link: (d.online_link as string) ?? '',
          pricing_type: ((d.pricing_type as string) ?? 'free') as PricingType,
          price: (d.price as number) ?? 0,
          deposit_amount: (d.deposit_amount as number) ?? 0,
          payment_methods: ((d.payment_methods as string[]) ?? ['free']) as PaymentMethod[],
          payment_instructions: (d.payment_instructions as string) ?? '',
          max_participants: (d.max_participants as number | null) ?? null,
          waitlist_enabled: (d.waitlist_enabled as boolean) ?? false,
          min_age: (d.min_age as number | null) ?? null,
          max_age: (d.max_age as number | null) ?? null,
          gender_restriction: ((d.gender_restriction as string) ?? 'any') as Gender,
          is_family_friendly: (d.is_family_friendly as boolean) ?? false,
          is_women_only: (d.is_women_only as boolean) ?? false,
          requires_approval: (d.requires_approval as boolean) ?? false,
          requires_emergency_contact: (d.requires_emergency_contact as boolean) ?? false,
          what_to_bring: (d.what_to_bring as string) ?? '',
          rules: (d.rules as string) ?? '',
          cancellation_policy: (d.cancellation_policy as string) ?? '',
          safety_notes: (d.safety_notes as string) ?? '',
          what_is_included: (d.what_is_included as string) ?? '',
        })
      } finally {
        setLoadingEdit(false)
      }
    })()
  }, [editId, user])

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <span className="text-4xl block mb-4">🔒</span>
        <h1 className="text-xl font-bold mb-2">Connexion requise</h1>
        <p className="text-gray-500 mb-6">Vous devez être connecté pour créer un événement.</p>
        <Button onClick={() => router.push('/login')}>Se connecter</Button>
      </div>
    )
  }

  if (loadingEdit) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-orange-500 mx-auto mb-4" />
          <p className="text-gray-500 text-sm">Chargement du brouillon…</p>
        </div>
      </div>
    )
  }

  const update = (key: keyof CreateEventFormData, value: unknown) => {
    setFormData(prev => ({ ...prev, [key]: value }))
    if (errors[key]) setErrors(prev => { const e = {...prev}; delete e[key]; return e })
  }

  const validateStep = (): boolean => {
    const newErrors: Record<string, string> = {}
    if (step === 0) {
      if (!formData.title.trim()) newErrors.title = 'Titre requis'
      if (!formData.category_id) newErrors.category_id = 'Catégorie requise'
      if (!formData.description.trim()) newErrors.description = 'Description requise'
      Object.assign(newErrors, eventMediaErrors(formData.images, formData.existing_images?.length ?? 0, formData.social_links ?? []))
    }
    if (step === 1) {
      if (!formData.start_date) newErrors.start_date = 'Date de début requise'
      if (!formData.end_date) newErrors.end_date = 'Date de fin requise'
      if (formData.start_date && formData.end_date && formData.end_date < formData.start_date) {
        newErrors.end_date = 'La date de fin doit être après le début'
      }
    }
    if (step === 2 && !formData.is_online) {
      if (!formData.wilaya_id) newErrors.wilaya_id = 'Wilaya requise'
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleNext = () => {
    if (validateStep()) setStep(s => Math.min(s + 1, STEPS.length - 1))
  }

  const handleSubmit = async (isDraft = false) => {
    if (loading) return
    const mediaErrors = eventMediaErrors(formData.images, formData.existing_images?.length ?? 0, formData.social_links ?? [], !isDraft)
    if (Object.keys(mediaErrors).length) {
      setErrors(mediaErrors)
      setStep(0)
      return
    }
    setLoading(true)
    try {
      const supabase = createSupabaseClient()

      // ── 1. Upload new image files ──────────────────────────────────────
      const uploadedImages: { url: string; path: string }[] = []
      for (const file of formData.images) {
        const path = `events/${user.id}/${Date.now()}-${file.name}`
        const url = await uploadFile('event-images', path, file)
        uploadedImages.push({ url, path })
      }

      // ── 2. Create or update the event row ─────────────────────────────
      let eventId: string

      if (editEventId) {
        await updateEvent(editEventId, {
          title: formData.title,
          category_id: formData.category_id,
          description: formData.description,
          social_links: (formData.social_links ?? []).map(link => socialLink(link)?.url).filter((link): link is string => !!link),
          language: formData.language,
          start_date: formData.start_date,
          end_date: formData.end_date,
          is_recurring: formData.is_recurring,
          recurrence_rule: formData.recurrence_rule || null,
          wilaya_id: formData.wilaya_id,
          city_id: formData.city_id,
          address: formData.address || null,
          meeting_point: formData.meeting_point || null,
          maps_link: formData.maps_link || null,
          is_online: formData.is_online,
          online_link: formData.online_link || null,
          pricing_type: formData.pricing_type,
          price: formData.price,
          deposit_amount: formData.deposit_amount,
          payment_methods: formData.payment_methods,
          payment_instructions: formData.payment_instructions || null,
          max_participants: formData.max_participants,
          waitlist_enabled: formData.waitlist_enabled,
          requires_approval: formData.requires_approval,
          gender_restriction: formData.gender_restriction,
          min_age: formData.min_age,
          max_age: formData.max_age,
          is_family_friendly: formData.is_family_friendly,
          is_women_only: formData.is_women_only,
          requires_emergency_contact: formData.requires_emergency_contact,
          what_to_bring: formData.what_to_bring || null,
          rules: formData.rules || null,
          cancellation_policy: formData.cancellation_policy || null,
          safety_notes: formData.safety_notes || null,
          what_is_included: formData.what_is_included || null,
          status: 'draft',
        })
        eventId = editEventId
      } else {
        const event = await createEvent({ ...formData, social_links: (formData.social_links ?? []).map(link => socialLink(link)?.url).filter((link): link is string => !!link) }, user.id, true)
        eventId = event.id
        setEditEventId(eventId)
      }

      // ── 3. Save images ─────────────────────────────────────────────────
      const retained = [...(formData.existing_images ?? [])].sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || a.order_index - b.order_index)
      const { data: currentImages, error: currentError } = await supabase.from('event_images').select('id').eq('event_id', eventId)
      if (currentError) throw currentError
      const removedIds = (currentImages ?? []).filter(image => !retained.some(keep => keep.id === image.id)).map(image => image.id)
      if (removedIds.length) {
        const { error } = await supabase.from('event_images').delete().eq('event_id', eventId).in('id', removedIds)
        if (error) throw error
      }
      for (let i = 0; i < retained.length; i++) {
        const { error } = await supabase.from('event_images').update({ is_cover: i === 0, order_index: i }).eq('event_id', eventId).eq('id', retained[i].id)
        if (error) throw error
      }
      if (uploadedImages.length > 0) {
        // On update: existing images stay; we just add new ones
        // Get current max order_index to append after
        const { data: existingImgs, error: existingError } = await supabase
          .from('event_images')
          .select('order_index')
          .eq('event_id', eventId)
          .order('order_index', { ascending: false })
          .limit(1)
        if (existingError) throw existingError
        const baseIndex = existingImgs?.[0]?.order_index != null
          ? existingImgs[0].order_index + 1
          : 0

        const { error: imageError } = await supabase.from('event_images').insert(
          uploadedImages.map(({ url }, i) => ({
            event_id: eventId,
            url,
            is_cover: baseIndex === 0 && i === 0,
            order_index: baseIndex + i,
          }))
        )
        if (imageError) throw imageError
        const { data: savedImages, error: savedError } = await supabase.from('event_images').select('*').eq('event_id', eventId)
        if (savedError) throw savedError
        setFormData(prev => ({ ...prev, images: [], existing_images: savedImages ?? [] }))
      }

      // ── 4. Save agenda items ───────────────────────────────────────────
      if (formData.agenda) {
        // Delete existing agenda items then reinsert
        const { error: deleteError } = await supabase.from('event_agenda_items').delete().eq('event_id', eventId)
        if (deleteError) throw deleteError
        const { error: agendaError } = formData.agenda.length ? await supabase.from('event_agenda_items').insert(
          formData.agenda.map((item, i) => ({
            event_id: eventId,
            start_time: item.time,
            title: item.title,
            description: item.description || null,
            order_index: i,
          }))
        ) : { error: null }
        if (agendaError) throw agendaError
      }

      if (!isDraft) await updateEvent(eventId, { status: 'pending_approval' })
      toast.success(isDraft ? '💾 Brouillon sauvegardé !' : 'Événement soumis à modération !')
      router.push(isDraft ? '/dashboard' : `/events/${eventId}`)
    } catch (err) {
      const message = err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
        ? err.message : t('somethingWentWrong')
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }

  const stepProps = { formData, update, errors }

  return (
    <div className="mx-auto max-w-3xl px-4 py-4">
      {/* Header */}
      <div className="mb-6">
        <h1 className="section-title mb-3">
          {editEventId ? 'Modifier l\'événement' : t('createEvent')}
        </h1>
        <p className="text-gray-500 text-sm">
          {editEventId ? 'Modifiez et soumettez votre événement à la modération.' : 'Préparez votre sortie, puis soumettez-la à la modération.'}
        </p>
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-1 mb-8 overflow-x-auto no-scrollbar">
        {STEPS.map((s, i) => (
          <div key={i} className="flex items-center gap-1 flex-shrink-0">
            <button
              onClick={() => i < step && setStep(i)}
              disabled={i > step}
              className={cn(
                'flex min-h-10 items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-colors',
                i === step ? 'bg-[var(--ink-950)] text-white' :
                i < step ? 'bg-[var(--bg-muted)] text-[var(--ink-800)] cursor-pointer' :
                'bg-white text-[var(--ink-500)]'
              )}
            >
              {i < step ? <Check className="w-3 h-3" /> : <span>{i + 1}</span>}
              <span>{s.label}</span>
            </button>
            {i < STEPS.length - 1 && (
              <ChevronRight className={`w-3 h-3 flex-shrink-0 ${i < step ? 'text-orange-400' : 'text-gray-200'}`} />
            )}
          </div>
        ))}
      </div>

      {/* Step content */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-6">
        {step === 0 && <Step1BasicInfo {...stepProps} />}
        {step === 1 && <Step2DateTime {...stepProps} />}
        {step === 2 && <Step3Location {...stepProps} />}
        {step === 3 && <Step4Tickets {...stepProps} />}
        {step === 4 && <Step5Safety {...stepProps} />}
        {step === 5 && <Step6Publish formData={formData} onDraft={() => handleSubmit(true)} loading={loading} />}
      </div>

      {/* Navigation */}
      <div className="flex gap-3 justify-between">
        {step > 0 ? (
          <Button variant="ghost" onClick={() => setStep(s => s - 1)} size="lg">
            <ChevronLeft className="w-4 h-4" />
            {t('previous')}
          </Button>
        ) : <div />}

        {step < STEPS.length - 1 ? (
          <Button onClick={handleNext} size="lg">
            {t('next')}
            <ChevronRight className="w-4 h-4" />
          </Button>
        ) : (
          <Button onClick={() => handleSubmit(false)} loading={loading} size="lg">
            🚀 {t('publishEvent')}
          </Button>
        )}
      </div>
    </div>
  )
}

export default function CreateEventPage() {
  return (
    <Suspense fallback={<div className="app-page"><div className="app-frame p-10 text-center text-[var(--ink-700)]">Chargement…</div></div>}>
      <CreateEventContent />
    </Suspense>
  )
}
