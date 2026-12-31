'use client'

import { Suspense, useState, useEffect, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronRight, ChevronLeft, Check, Lock, RotateCcw, Copy } from 'lucide-react'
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
import { fromAlgiersInput, toAlgiersInput } from '@/lib/algiers-time'
import { eventStepErrors, firstInvalidStep, readEventDraft, writeEventDraft, clearEventDraft, carryOverFromEvent, CARRIED_OVER_FIELDS, type StoredEventDraft, agendaError, agendaRows } from '@/lib/event-draft'

const STEPS = ['Infos', 'Date', 'Lieu', 'Tickets', 'Sécurité', 'Publier'].map(label => ({ label }))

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
  payment_deadline_hours: null,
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
  const { user } = useAuth()
  const { t } = useLocale()
  const router = useRouter()
  const searchParams = useSearchParams()
  const editId = searchParams?.get('edit') ?? null

  const [step, setStep] = useState(0)
  const [formData, setFormData] = useState<CreateEventFormData>(defaultFormData)
  const [editEventId, setEditEventId] = useState<string | null>(null)
  // A live event stays live when edited: participants are told what changed.
  const [editingLive, setEditingLive] = useState(false)
  const [loading, setLoading] = useState(false)
  const [loadingEdit, setLoadingEdit] = useState(!!editId)
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Autosave for new events: a long form should survive a closed tab or a lost connection.
  const draftKey = user && !editId ? user.id : null
  const [checkedDraftKey, setCheckedDraftKey] = useState<string | null>(null)
  const [restorable, setRestorable] = useState<StoredEventDraft | null>(null)
  if (draftKey !== checkedDraftKey) {
    setCheckedDraftKey(draftKey)
    setRestorable(draftKey ? readEventDraft(draftKey) : null)
  }
  // A new event starts from the organizer's last one: departure point, socials,
  // prices, rules… rarely change between outings. Only a pristine form is filled.
  const [prefilledFrom, setPrefilledFrom] = useState<string | null>(null)
  const touched = useRef(false)
  useEffect(() => {
    if (!draftKey) return
    let active = true
    void createSupabaseClient().from('events').select(CARRIED_OVER_FIELDS.join(', ') + ', title')
      .eq('organizer_id', draftKey).neq('status', 'archived')
      .order('created_at', { ascending: false }).limit(1).maybeSingle()
      .then(({ data, error }) => {
        if (!active || error || !data) return
        if (touched.current) return
        const previous = data as unknown as Record<string, unknown>
        setFormData({ ...defaultFormData, ...carryOverFromEvent(previous) })
        setPrefilledFrom(typeof previous.title === 'string' ? previous.title : 'votre dernier événement')
      })
    return () => { active = false }
  }, [draftKey])

  useEffect(() => {
    if (!draftKey || restorable || editEventId) return
    const timer = setTimeout(() => writeEventDraft(draftKey, formData, step), 600)
    return () => clearTimeout(timer)
  }, [draftKey, restorable, editEventId, formData, step])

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
        setEditingLive(d.status === 'published')
        setFormData({
          title: (d.title as string) ?? '',
          category_id: (d.category_id as number) ?? 1,
          description: (d.description as string) ?? '',
          images: [],
          existing_images: (d.images as CreateEventFormData['existing_images']) ?? [],
          social_links: (d.social_links as string[]) ?? [],
          is_public: (d.is_public as boolean) ?? true,
          language: ((d.language as string) ?? 'fr') as Language,
          start_date: toAlgiersInput(d.start_date as string),
          end_date: toAlgiersInput(d.end_date as string),
          is_recurring: (d.is_recurring as boolean) ?? false,
          recurrence_rule: (d.recurrence_rule as string) ?? '',
          agenda: agendaRaw.map((a, i) => ({
            start_time: (a.start_time as string) ?? '',
            end_time: (a.end_time as string | null) ?? null,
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
          payment_deadline_hours: (d.payment_deadline_hours as number | null) ?? null,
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
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <Lock className="mx-auto mb-4 h-8 w-8 text-[var(--ink-500)]" strokeWidth={1.5} aria-hidden="true" />
        <h1 className="mb-2 font-display text-2xl">Connexion requise</h1>
        <p className="mb-6 text-sm text-[var(--ink-700)]">Vous devez être connecté pour créer un événement.</p>
        <Button onClick={() => router.push('/login')}>Se connecter</Button>
      </div>
    )
  }

  if (loadingEdit) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="mx-auto mb-4 h-8 w-8 rounded-full border-2 border-[var(--line)] border-b-[var(--brand)] motion-safe:animate-spin" />
          <p className="text-sm text-[var(--ink-700)]">Chargement du brouillon…</p>
        </div>
      </div>
    )
  }

  const update = (key: keyof CreateEventFormData, value: unknown) => {
    touched.current = true
    setFormData(prev => ({ ...prev, [key]: value }))
    if (errors[key]) setErrors(prev => { const e = {...prev}; delete e[key]; return e })
  }

  const validateStep = (): boolean => {
    const newErrors = eventStepErrors(step, formData, Date.now())
    if (step === 0) Object.assign(newErrors, eventMediaErrors(formData.images, formData.existing_images?.length ?? 0, formData.social_links ?? []))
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
    // A half-filled schedule step would be refused by the database, drafts included.
    const agendaProblem = agendaError(formData.agenda)
    if (agendaProblem) {
      setErrors({ agenda: agendaProblem })
      setStep(1)
      toast.error(agendaProblem)
      return
    }
    // Publishing re-checks every step: dates may have passed since they were entered.
    if (!isDraft) {
      const invalid = firstInvalidStep(formData, Date.now())
      if (invalid) {
        setErrors(invalid.errors)
        setStep(invalid.step)
        toast.error('Vérifiez les champs signalés avant de publier.')
        return
      }
    }
    setLoading(true)
    try {
      const supabase = createSupabaseClient()

      // ── 1. Upload new image files, all at once, under collision-free names ──
      const uploadedImages = await Promise.all(formData.images.map(async file => {
        const extension = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as Record<string, string>)[file.type] ?? 'jpg'
        const path = `events/${user.id}/${crypto.randomUUID()}.${extension}`
        return { url: await uploadFile('event-images', path, file), path }
      }))
      const startDate = fromAlgiersInput(formData.start_date)
      const endDate = fromAlgiersInput(formData.end_date)

      // ── 2. Create or update the event row ─────────────────────────────
      let eventId: string

      if (editEventId) {
        await updateEvent(editEventId, {
          title: formData.title,
          category_id: formData.category_id,
          description: formData.description,
          social_links: (formData.social_links ?? []).map(link => socialLink(link)?.url).filter((link): link is string => !!link),
          language: formData.language,
          start_date: startDate,
          end_date: endDate,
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
          payment_deadline_hours: formData.pricing_type === 'free' ? null : formData.payment_deadline_hours,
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
          ...(editingLive ? {} : { status: 'draft' as const }),
        })
        eventId = editEventId
      } else {
        const event = await createEvent({ ...formData, start_date: startDate, end_date: endDate, social_links: (formData.social_links ?? []).map(link => socialLink(link)?.url).filter((link): link is string => !!link) }, user.id, true)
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
      const reordered = await Promise.all(retained.map((image, i) =>
        supabase.from('event_images').update({ is_cover: i === 0, order_index: i }).eq('event_id', eventId).eq('id', image.id)))
      const reorderError = reordered.find(result => result.error)?.error
      if (reorderError) throw reorderError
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
        const rows = agendaRows(formData.agenda, eventId)
        const { error: agendaSaveError } = rows.length ? await supabase.from('event_agenda_items').insert(rows) : { error: null }
        if (agendaSaveError) throw agendaSaveError
      }

      if (editingLive) {
        toast.success('Modifications publiées. Les participants sont prévenus des changements d’horaire ou de lieu.')
        router.push(`/events/${eventId}`)
        return
      }
      if (!isDraft) await updateEvent(eventId, { status: 'pending_approval' })
      if (draftKey) clearEventDraft(draftKey)
      toast.success(isDraft ? 'Brouillon enregistré' : 'Événement envoyé en modération')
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
        <h1 id="wizard-title" className="section-title-lg mb-3">
          {editEventId ? 'Modifier l\'événement' : t('createEvent')}
        </h1>
        <p className="text-sm text-[var(--ink-700)]">
          {editingLive ? 'Cet événement est en ligne. Vos modifications sont publiées tout de suite et les inscrits sont prévenus d’un changement d’horaire ou de lieu.' : editEventId ? 'Modifiez et soumettez votre événement à la modération.' : 'Préparez votre sortie, puis soumettez-la à la modération. Votre saisie est enregistrée sur cet appareil.'}
        </p>
      </div>

      {prefilledFrom && !restorable && !editEventId && (
        <div role="status" className="mb-6 grid grid-cols-[auto_1fr] items-start gap-x-3 gap-y-3 rounded-[var(--radius-xl)] border border-[var(--line)] bg-white p-4 sm:flex sm:items-center">
          <Copy className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[var(--ink-500)] sm:mt-0" strokeWidth={1.5} aria-hidden="true" />
          <p className="min-w-0 flex-1 text-sm leading-relaxed text-[var(--ink-800)]">
            Lieu, réseaux, tarifs et règles repris de « {prefilledFrom} ». Il reste le titre, la description, les dates et les photos.
          </p>
          <div className="col-start-2">
            <Button size="sm" variant="outline" onClick={() => { setFormData(defaultFormData); setPrefilledFrom(null) }}>Repartir de zéro</Button>
          </div>
        </div>
      )}

      {restorable && (
        <div role="status" className="mb-6 grid grid-cols-[auto_1fr] items-start gap-x-3 gap-y-3 rounded-[var(--radius-xl)] border border-[var(--line)] bg-white p-4 sm:flex sm:items-center">
          <RotateCcw className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[var(--ink-500)] sm:mt-0" strokeWidth={1.5} aria-hidden="true" />
          <p className="min-w-0 flex-1 text-sm leading-relaxed text-[var(--ink-800)]">
            Une saisie non terminée{restorable.formData.title ? <> (« {restorable.formData.title} »)</> : null} a été retrouvée.
          </p>
          <div className="col-start-2 flex items-center gap-2">
            <Button size="sm" onClick={() => { setFormData({ ...defaultFormData, ...restorable.formData, images: [] }); setStep(restorable.step); setRestorable(null); setPrefilledFrom(null); touched.current = true }}>Reprendre</Button>
            <Button size="sm" variant="ghost" onClick={() => { if (draftKey) clearEventDraft(draftKey); setRestorable(null) }}>Ignorer</Button>
          </div>
        </div>
      )}

      {/* Step indicator */}
      <div className="mb-8">
        <div role="progressbar" aria-labelledby="wizard-title" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1} aria-valuetext={`${step + 1} / ${STEPS.length} · ${STEPS[step].label}`}
          className="mb-4 h-1.5 overflow-hidden rounded-full bg-[var(--bg-muted)]">
          <div className="h-full rounded-full bg-[var(--brand)] transition-[width] duration-300" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
        <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 no-scrollbar">
          {STEPS.map((s, i) => (
            <button
              key={i}
              type="button"
              onClick={() => i < step && setStep(i)}
              disabled={i > step}
              aria-current={i === step ? 'step' : undefined}
              className={cn(
                'flex min-h-10 shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors',
                i === step ? 'bg-[var(--forest)] text-[var(--forest-ink)]' :
                i < step ? 'cursor-pointer bg-white text-[var(--ink-800)] ring-1 ring-inset ring-[var(--line)] hover:bg-[var(--bg-muted)]' :
                'text-[var(--ink-500)]'
              )}
            >
              {i < step ? <Check className="h-3.5 w-3.5 text-[var(--success)]" /> : <span className="tabular-nums">{i + 1}</span>}
              <span>{s.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Step content */}
      <div className="mb-6 rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-5 sm:p-6">
        {step === 0 && <Step1BasicInfo {...stepProps} />}
        {step === 1 && <Step2DateTime {...stepProps} />}
        {step === 2 && <Step3Location {...stepProps} />}
        {step === 3 && <Step4Tickets {...stepProps} />}
        {step === 4 && <Step5Safety {...stepProps} />}
        {step === 5 && <Step6Publish formData={formData} onDraft={() => handleSubmit(true)} loading={loading} live={editingLive} />}
      </div>

      {/* Navigation */}
      <div className="flex gap-3 justify-between">
        {step > 0 ? (
          <Button variant="ghost" onClick={() => setStep(s => s - 1)} size="lg">
            <ChevronLeft className="h-4 w-4 rtl:-scale-x-100" />
            {t('previous')}
          </Button>
        ) : <div />}

        {step < STEPS.length - 1 ? (
          <Button onClick={handleNext} size="lg">
            {t('next')}
            <ChevronRight className="h-4 w-4 rtl:-scale-x-100" />
          </Button>
        ) : (
          <Button onClick={() => handleSubmit(false)} loading={loading} size="lg">
            {editingLive ? 'Enregistrer les modifications' : t('publishEvent')}
          </Button>
        )}
      </div>
    </div>
  )
}

export default function CreateEventPage() {
  return (
    <Suspense fallback={<div className="app-page"><div className="rounded-[var(--radius-2xl)] border border-[var(--line)] bg-white p-10 text-center text-[var(--ink-700)]">Chargement…</div></div>}>
      <CreateEventContent />
    </Suspense>
  )
}
