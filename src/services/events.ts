import { createSupabaseClient } from '@/lib/supabase'
import { notificationCopy, notifiedOk, type NotificationData } from '@/lib/notification-copy'
import { shiftedDates } from '@/lib/event-draft'

export { notifiedOk }
import { generateSlug } from '@/lib/utils'
import { getPublicProfiles } from '@/lib/public-profiles'
import { eventDateBoundary, containsPattern } from '@/lib/event-filters'
import type { Event, CreateEventFormData, FilterState, EventParticipant, Review } from '@/types'

export async function getEvents(filters?: Partial<FilterState>, limit = 20, offset = 0) {
  const supabase = createSupabaseClient()
  let query = supabase
    .from('events')
    .select(`
      *,
      category:event_categories(*),
      wilaya:wilayas(*),
      city:cities(*),
      images:event_images(*)
    `)
    .eq('status', 'published')
    .eq('is_public', true)
    .gte('end_date', new Date().toISOString())

  if (filters?.search) {
    query = query.ilike('title', containsPattern(filters.search))
  }
  if (filters?.category_id) {
    query = query.eq('category_id', filters.category_id)
  }
  if (filters?.wilaya_id) {
    query = query.eq('wilaya_id', filters.wilaya_id)
  }
  if (filters?.city_id) {
    query = query.eq('city_id', filters.city_id)
  }
  if (filters?.is_free === true) {
    query = query.eq('pricing_type', 'free')
  } else if (filters?.is_free === false) {
    query = query.neq('pricing_type', 'free')
  }
  if (filters?.is_family_friendly) {
    query = query.eq('is_family_friendly', true)
  }
  if (filters?.is_online !== null && filters?.is_online !== undefined) {
    query = query.eq('is_online', filters.is_online)
  }
  if (filters?.verified_only) {
    const { data: verifiedOrganizers, error: verifiedError } = await supabase
      .from('public_profiles')
      .select('user_id')
      .eq('is_verified', true)
    if (verifiedError) throw verifiedError
    const ids = (verifiedOrganizers ?? []).map(p => p.user_id)
    if (ids.length > 0) {
      query = query.in('organizer_id', ids)
    } else {
      return []
    }
  }
  if (filters?.date_from) {
    query = query.gte('start_date', eventDateBoundary(filters.date_from))
  }
  if (filters?.date_to) {
    query = query.lte('start_date', eventDateBoundary(filters.date_to, true))
  }
  if (filters?.gender) {
    query = query.in('gender_restriction', [filters.gender, 'any'])
  }

  const sort = filters?.sort ?? 'newest'
  if (sort === 'newest') query = query.order('created_at', { ascending: false })
  else if (sort === 'popular') query = query.order('views_count', { ascending: false })
  else if (sort === 'cheapest') query = query.order('price', { ascending: true })
  else if (sort === 'date') query = query.order('start_date', { ascending: true })

  query = query.range(offset, offset + limit - 1)

  const { data, error } = await query
  if (error) throw error
  const profiles = await getPublicProfiles(supabase, data.map(event => event.organizer_id))
  return data.map(event => ({ ...event, organizer: profiles.get(event.organizer_id) })) as unknown as Event[]
}

export async function getFeaturedEvents(limit = 6) {
  const supabase = createSupabaseClient()
  const { data: ids } = await supabase.rpc('featured_ids')
  const condition = ids?.length ? 'is_featured.eq.true,id.in.(' + ids.join(',') + ')' : 'is_featured.eq.true'
  const { data, error } = await supabase
    .from('events')
    .select(`
      *,
      category:event_categories(*),
      wilaya:wilayas(*),
      images:event_images(*)
    `)
    .eq('status', 'published')
    .eq('is_public', true)
    .or(condition)
    .gte('end_date', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  const profiles = await getPublicProfiles(supabase, data.map(event => event.organizer_id))
  return data.map(event => ({ ...event, organizer: profiles.get(event.organizer_id) })) as unknown as Event[]
}

/** Recently finished public outings, newest first: shown while nothing is coming up. */
export async function getRecentPastEvents(limit = 3) {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase
    .from('events')
    .select('*, category:event_categories(*), wilaya:wilayas(*), city:cities(*), images:event_images(*)')
    .eq('status', 'published')
    .eq('is_public', true)
    .lt('end_date', new Date().toISOString())
    .order('end_date', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data as unknown as Event[]
}

export async function getEventByIdOrSlug(idOrSlug: string) {
  const supabase = createSupabaseClient()
  let query = supabase
    .from('events')
    .select(`
      *,
      category:event_categories(*),
      wilaya:wilayas(*),
      city:cities(*),
      images:event_images(*),
      agenda:event_agenda_items(*, time:start_time)
    `)

  // Try UUID first, then slug
  const isUUID = /^[0-9a-f-]{36}$/.test(idOrSlug)
  if (isUUID) {
    query = query.eq('id', idOrSlug)
  } else {
    query = query.eq('slug', idOrSlug)
  }

  const { data, error } = await query.single()
  if (error) throw error

  // Fire-and-forget view increment — uses rpc for atomicity
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase.rpc('increment_event_views' as any, { event_id: data.id }).then(() => {})

  const profiles = await getPublicProfiles(supabase, [data.organizer_id])
  return { ...data, organizer: profiles.get(data.organizer_id) } as unknown as Event
}

export async function createEvent(formData: Partial<CreateEventFormData>, organizerId: string, isDraft = false) {
  const supabase = createSupabaseClient()

  const eventData = {
    organizer_id: organizerId,
    category_id: formData.category_id ?? 1,
    title: formData.title ?? '',
    slug: generateSlug(formData.title ?? 'event'),
    description: formData.description ?? '',
    social_links: (formData.social_links ?? []).filter(link => link.trim()),
    language: formData.language ?? 'fr',
    start_date: formData.start_date ?? new Date().toISOString(),
    end_date: formData.end_date ?? new Date().toISOString(),
    is_recurring: formData.is_recurring ?? false,
    recurrence_rule: formData.recurrence_rule || null,
    wilaya_id: formData.wilaya_id ?? null,
    city_id: formData.city_id ?? null,
    address: formData.address || null,
    meeting_point: formData.meeting_point || null,
    maps_link: formData.maps_link || null,
    is_online: formData.is_online ?? false,
    online_link: formData.online_link || null,
    pricing_type: formData.pricing_type ?? 'free',
    price: formData.price ?? 0,
    deposit_amount: formData.deposit_amount ?? 0,
    payment_methods: formData.payment_methods ?? ['free'],
    payment_instructions: formData.payment_instructions || null,
    payment_deadline_hours: formData.pricing_type === 'free' ? null : formData.payment_deadline_hours ?? null,
    max_participants: formData.max_participants ?? null,
    waitlist_enabled: formData.waitlist_enabled ?? false,
    requires_approval: formData.requires_approval ?? false,
    gender_restriction: formData.gender_restriction ?? 'any',
    min_age: formData.min_age ?? null,
    max_age: formData.max_age ?? null,
    is_family_friendly: formData.is_family_friendly ?? false,
    is_women_only: formData.is_women_only ?? false,
    requires_emergency_contact: formData.requires_emergency_contact ?? false,
    what_to_bring: formData.what_to_bring || null,
    rules: formData.rules || null,
    cancellation_policy: formData.cancellation_policy || null,
    safety_notes: formData.safety_notes || null,
    what_is_included: formData.what_is_included || null,
    is_public: formData.is_public ?? true,
    status: isDraft ? 'draft' : 'pending_approval',
    current_participants: 0,
    views_count: 0,
    saves_count: 0,
  }

  const { data, error } = await supabase
    .from('events')
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .insert(eventData as any)
    .select()
    .single()
  if (error) throw error
  return data
}

/**
 * "Nouvelle date": a draft copy of a past or current event at a new start
 * time, with its photos, programme and socials, ready to review and submit.
 */
export async function scheduleEventAgain(eventId: string, organizerId: string, newStartIso: string) {
  const supabase = createSupabaseClient()
  const { data: source, error } = await supabase.from('events')
    .select('*, images:event_images(url, is_cover, order_index), agenda:event_agenda_items(start_time, title, description, order_index)')
    .eq('id', eventId).eq('organizer_id', organizerId).single()
  if (error) throw error
  const original = source as unknown as Record<string, unknown> & {
    title: string; start_date: string; end_date: string
    images: { url: string; is_cover: boolean; order_index: number }[]
    agenda: { start_time: string; title: string; description: string | null; order_index: number }[]
  }
  const omitted = new Set(['id', 'images', 'agenda', 'slug', 'status', 'created_at', 'updated_at', 'published_at',
    'current_participants', 'views_count', 'saves_count', 'is_featured', 'is_sponsored', 'is_recommended', 'rejection_reason', 'organizer', 'category', 'wilaya', 'city'])
  const copy = Object.fromEntries(Object.entries(original).filter(([key]) => !omitted.has(key)))
  const { data: created, error: insertError } = await supabase.from('events').insert({
    ...copy,
    ...shiftedDates(original.start_date, original.end_date, newStartIso),
    organizer_id: organizerId,
    slug: generateSlug(original.title),
    status: 'draft',
    current_participants: 0, views_count: 0, saves_count: 0,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any).select('id').single()
  if (insertError) throw insertError
  const id = (created as { id: string }).id
  const [images, agenda] = await Promise.all([
    original.images?.length ? supabase.from('event_images').insert(original.images.map(image => ({ ...image, event_id: id }))) : { error: null },
    original.agenda?.length ? supabase.from('event_agenda_items').insert(original.agenda.map(item => ({ ...item, event_id: id }))) : { error: null },
  ])
  if (images.error) throw images.error
  if (agenda.error) throw agenda.error
  return id
}

export async function updateEvent(eventId: string, updates: Record<string, unknown>) {
  const supabase = createSupabaseClient()
  // Strip joined/computed fields — they are handled separately (images, agenda, etc.)
  const {
    category, wilaya, city, images, agenda, organizer,
    organizer_profile,
    ...dbUpdates
  } = updates as Record<string, unknown>
  void category; void wilaya; void city; void images; void agenda
  void organizer; void organizer_profile
  const { data, error } = await supabase
    .from('events')
    .update({ ...dbUpdates, updated_at: new Date().toISOString() })
    .eq('id', eventId)
    .select()
    .single()
  if (error) throw error
  return data
}

const JOIN_ERRORS: [RegExp, string][] = [
  [/Event is full/i, 'Cette sortie est complète.'],
  [/Emergency contact required/i, 'Un contact d’urgence est requis pour cette sortie.'],
  [/not open for registration/i, 'Les inscriptions à cette sortie sont fermées.'],
  [/Organizers cannot join/i, 'Vous organisez cette sortie : inutile de vous y inscrire.'],
  [/Authentication required/i, 'Connectez-vous pour vous inscrire.'],
  [/Phone number required/i, 'Ajoutez votre numéro de téléphone à votre profil pour rejoindre une sortie.'],
]

/**
 * Registers the member. The database decides the status (approval, waitlist,
 * capacity under a row lock), so there is no read-then-write race here.
 */
export async function joinEvent(eventId: string, userId: string, options?: {
  companions?: string[]
  emergencyContactName?: string
  emergencyContactPhone?: string
  notes?: string
}) {
  const { data, error } = await createSupabaseClient()
    .from('event_participants')
    .insert({
      event_id: eventId,
      user_id: userId,
      status: 'pending',
      companions: options?.companions ?? [],
      notes: options?.notes?.trim().slice(0, 500) || null,
      emergency_contact_name: options?.emergencyContactName?.trim() || null,
      emergency_contact_phone: options?.emergencyContactPhone?.trim() || null,
    })
    .select()
    .single()

  if (error) {
    if (error.code === '23505') throw new Error('Vous êtes déjà inscrit à cette sortie.')
    throw new Error(JOIN_ERRORS.find(([pattern]) => pattern.test(error.message))?.[1] ?? 'Inscription impossible pour le moment. Réessayez dans un instant.')
  }
  return data
}

/** Reopens the member's own cancelled registration (see migration 202612230001). */
export async function rejoinEvent(eventId: string, options?: {
  companions?: string[]
  emergencyContactName?: string
  emergencyContactPhone?: string
  notes?: string
}) {
  const { data, error } = await createSupabaseClient().rpc('rejoin_event' as never, {
    target_event: eventId,
    contact_name: options?.emergencyContactName ?? null,
    contact_phone: options?.emergencyContactPhone ?? null,
    guests: options?.companions ?? [],
    note: options?.notes ?? null,
  } as never)
  if (error) {
    if (error.code === 'PGRST202' || /rejoin_event/.test(error.message)) throw new Error('La réinscription n’est pas encore disponible. Contactez l’organisateur.')
    if (/payment is still attached/i.test(error.message)) throw new Error('Un paiement est encore lié à cette inscription. Contactez l’organisateur.')
    throw new Error(JOIN_ERRORS.find(([pattern]) => pattern.test(error.message))?.[1] ?? 'Réinscription impossible pour le moment. Réessayez dans un instant.')
  }
  return data as unknown as Record<string, unknown> & { status: string }
}

export async function cancelParticipation(participantId: string, userId: string) {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase
    .from('event_participants')
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('id', participantId)
    .eq('user_id', userId)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function approveParticipant(participantId: string) {
  const supabase = createSupabaseClient()
  const { data: participant } = await supabase
    .from('event_participants')
    .select('*')
    .eq('id', participantId)
    .single()

  if (!participant) throw new Error('Participant not found')

  const { data: eventData } = await supabase
    .from('events')
    .select('current_participants, title')
    .eq('id', participant.event_id)
    .single()

  const { data, error } = await supabase
    .from('event_participants')
    .update({ status: 'approved', updated_at: new Date().toISOString() })
    .eq('id', participantId)
    .select()
    .single()
  if (error) throw error

  const notified = await notifiedOk(createNotification(participant.user_id, 'join_request_approved', {
    event_id: participant.event_id,
    event_title: eventData?.title,
  }))

  return { ...data, notified }
}

/**
 * Accepts several requests in order. The database refuses once the event is
 * full, so this stops there instead of over-filling, then notifies everyone
 * accepted in one insert.
 */
export async function approveParticipants(participantIds: string[], eventId: string, eventTitle: string) {
  const supabase = createSupabaseClient()
  const approvedUsers: string[] = []
  let full = false
  let failed = 0
  for (const id of participantIds) {
    const { data, error } = await supabase.from('event_participants')
      .update({ status: 'approved', updated_at: new Date().toISOString() })
      .eq('id', id).eq('event_id', eventId).in('status', ['pending', 'waitlisted'])
      .select('user_id').maybeSingle()
    if (error && /Event is full/i.test(error.message)) { full = true; break }
    if (error || !data) { failed++; continue }
    approvedUsers.push(data.user_id)
  }
  const notified = await notifiedOk(createNotifications(approvedUsers, 'join_request_approved', { event_id: eventId, event_title: eventTitle }))
  return { approved: approvedUsers.length, remaining: participantIds.length - approvedUsers.length - failed, full, failed, notified }
}

export async function rejectParticipant(participantId: string, reason?: string) {
  const supabase = createSupabaseClient()
  const { data: participant } = await supabase
    .from('event_participants')
    .select('*')
    .eq('id', participantId)
    .single()

  if (!participant) throw new Error('Participant not found')

  const { data, error } = await supabase
    .from('event_participants')
    .update({ status: 'rejected', notes: reason ?? null, updated_at: new Date().toISOString() })
    .eq('id', participantId)
    .select()
    .single()
  if (error) throw error

  const { data: eventData } = await supabase.from('events').select('title').eq('id', participant.event_id).maybeSingle()
  const notified = await notifiedOk(createNotification(participant.user_id, 'join_request_rejected', {
    event_id: participant.event_id,
    event_title: eventData?.title,
    reason,
  }))

  return { ...data, notified }
}

export async function checkInParticipant(participantId: string) {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase
    .from('event_participants')
    .update({
      status: 'checked_in',
      checked_in_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', participantId)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function confirmPayment(participantId: string) {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase.rpc('review_payment', {
    registration_id: participantId, accepted: true,
  })
  if (error) throw error
  return data
}

export async function rejectPayment(participantId: string) {
  const { data, error } = await createSupabaseClient().rpc('review_payment', {
    registration_id: participantId, accepted: false,
  })
  if (error) throw error
  return data
}

export async function getEventParticipants(eventId: string): Promise<EventParticipant[]> {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase.rpc('get_event_participants', { target_event: eventId })

  if (error) throw error
  return data as unknown as EventParticipant[]
}

export async function getSimilarEvents(eventId: string, categoryId: number, wilayaId?: number, limit = 4) {
  const supabase = createSupabaseClient()
  let query = supabase
    .from('events')
    .select(`
      *,
      category:event_categories(*),
      wilaya:wilayas(*),
      images:event_images(*)
    `)
    .eq('status', 'published')
    .eq('is_public', true)
    .gte('end_date', new Date().toISOString())
    .eq('category_id', categoryId)
    .neq('id', eventId)
    .limit(limit)

  if (wilayaId) query = query.eq('wilaya_id', wilayaId)

  const { data, error } = await query
  if (error) throw error
  const profiles = await getPublicProfiles(supabase, data.map(event => event.organizer_id))
  return data.map(event => ({ ...event, organizer: profiles.get(event.organizer_id) })) as unknown as Event[]
}

export async function saveEvent(eventId: string, userId: string) {
  const supabase = createSupabaseClient()
  const { error } = await supabase
    .from('saved_events')
    .insert({ event_id: eventId, user_id: userId })
  if (error && error.code !== '23505') throw error

  // Atomic increment via rpc
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await supabase.rpc('increment_event_saves' as any, { event_id: eventId })
}

export async function unsaveEvent(eventId: string, userId: string) {
  const supabase = createSupabaseClient()
  const { error } = await supabase.from('saved_events').delete().eq('event_id', eventId).eq('user_id', userId)
  if (error) throw error
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await supabase.rpc('decrement_event_saves' as any, { event_id: eventId })
}

export async function isEventSaved(eventId: string, userId: string): Promise<boolean> {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase
    .from('saved_events')
    .select('id')
    .eq('event_id', eventId)
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return !!data
}

export async function featureEvent(eventId: string, isFeatured: boolean) {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase
    .from('events')
    .update({ is_featured: isFeatured })
    .eq('id', eventId)
    .select()
    .single()
  if (error) throw error
  return data
}

/**
 * Writes notifications for other members. Throws when the database refuses
 * (Supabase reports policy failures in the result, not by throwing).
 */
export async function createNotifications(userIds: string[], type: string, data: NotificationData) {
  if (!userIds.length) return
  const { title, body } = notificationCopy(type, data)
  const { error } = await createSupabaseClient().from('notifications')
    .insert([...new Set(userIds)].map(user_id => ({ user_id, type, title, body, data, is_read: false })))
  if (error) throw error
}

export function createNotification(userId: string, type: string, data: NotificationData) {
  return createNotifications([userId], type, data)
}

/** Reviews of one outing, newest first, with each reviewer's public profile. */
export async function getEventReviews(eventId: string): Promise<Review[]> {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase.from('reviews').select('*')
    .eq('event_id', eventId).eq('is_organizer_review', true)
    .order('created_at', { ascending: false }).limit(50)
  if (error) throw error
  const profiles = await getPublicProfiles(supabase, data.map(review => review.reviewer_id))
  return data.map(review => ({ ...review, reviewer: profiles.get(review.reviewer_id) })) as Review[]
}

/** The latest reviews an organizer received, with the outing each one is about. */
export async function getOrganizerReviews(organizerId: string, limit = 6): Promise<Review[]> {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase.from('reviews').select('*, event:events(title)')
    .eq('reviewee_id', organizerId).eq('is_organizer_review', true)
    .order('created_at', { ascending: false }).limit(limit)
  if (error) throw error
  const profiles = await getPublicProfiles(supabase, data.map(review => review.reviewer_id))
  return data.map(({ event, ...review }) => ({
    ...review,
    event_title: (event as { title?: string } | null)?.title,
    reviewer: profiles.get(review.reviewer_id),
  })) as Review[]
}

/** Creates the member's review of an outing, or updates it when there is one. */
export async function saveReview(input: {
  id?: string
  eventId: string
  reviewerId: string
  organizerId: string
  rating: number
  comment: string
  tags: string[]
}) {
  const supabase = createSupabaseClient()
  const fields = { rating: input.rating, comment: input.comment.trim() || null, tags: input.tags }
  const query = input.id
    ? supabase.from('reviews').update(fields).eq('id', input.id).eq('reviewer_id', input.reviewerId)
    : supabase.from('reviews').insert({ ...fields, event_id: input.eventId, reviewer_id: input.reviewerId, reviewee_id: input.organizerId, is_organizer_review: true })
  const { data, error } = await query.select().single()
  if (error) throw error
  return data as Review
}

export async function deleteReview(reviewId: string, reviewerId: string) {
  const supabase = createSupabaseClient()
  const { error } = await supabase.from('reviews').delete().eq('id', reviewId).eq('reviewer_id', reviewerId)
  if (error) throw error
}

export async function reportEvent(
  reporterId: string,
  eventId: string | null,
  userId: string | null,
  reason: string,
  description?: string
) {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase
    .from('reports')
    .insert({
      reporter_id: reporterId,
      event_id: eventId,
      user_id: userId,
      reason,
      description: description ?? null,
      status: 'pending',
    })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function verifyOrganizer(userId: string) {
  const supabase = createSupabaseClient()
  // Supabase reports failures (including RLS-filtered zero-row updates) in the
  // result rather than by throwing, so require exactly one written row each.
  // Upsert: organizers promoted by role change may not have this row yet.
  await supabase
    .from('organizer_profiles')
    .upsert({ user_id: userId, is_verified: true, verification_status: 'approved' }, { onConflict: 'user_id' })
    .select('user_id')
    .single()
    .throwOnError()

  await supabase
    .from('profiles')
    .update({ role: 'verified_organizer', is_verified: true })
    .eq('user_id', userId)
    .select('user_id')
    .single()
    .throwOnError()
}

export async function sendMessage(
  chatId: string,
  senderId: string,
  content: string,
  imageUrl?: string
) {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase
    .from('messages')
    .insert({
      chat_id: chatId,
      sender_id: senderId,
      content,
      image_url: imageUrl ?? null,
      is_system_message: false,
      is_announcement: false,
      read_by: [senderId],
    })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function createAnnouncement(
  eventId: string,
  organizerId: string,
  title: string,
  content: string,
  urgent = false
) {
  const supabase = createSupabaseClient()
  const { data, error } = await supabase
    .from('event_announcements')
    .insert({ event_id: eventId, organizer_id: organizerId, title, content })
    .select()
    .single()
  if (error) throw error

  // One insert for every confirmed participant; the announcement itself is already saved.
  const [{ data: participants, error: participantsError }, { data: eventData }] = await Promise.all([
    supabase.from('event_participants').select('user_id').eq('event_id', eventId)
      .in('status', ['approved', 'payment_pending', 'paid', 'confirmed', 'checked_in']),
    supabase.from('events').select('title').eq('id', eventId).maybeSingle(),
  ])
  const recipients = (participants ?? []).map(p => p.user_id).filter(id => id !== organizerId)
  // Urgent notices reach waiting members too, and are not muted by preferences.
  const urgentRecipients = urgent ? await supabase.from('event_participants').select('user_id').eq('event_id', eventId)
    .in('status', ['pending', 'waitlisted']).then(r => (r.data ?? []).map(p => p.user_id).filter(id => id !== organizerId)) : []
  const everyone = [...new Set([...recipients, ...urgentRecipients])]
  const notified = !participantsError && await notifiedOk(createNotifications(everyone, urgent ? 'urgent_announcement' : 'organizer_announcement', {
    event_id: eventId, event_title: eventData?.title, title, content,
  }))

  // Also pin it in the event's group chat, where members talk about the outing.
  if (urgent) {
    const { data: chat } = await supabase.from('chats').select('id').eq('event_id', eventId).eq('type', 'event').limit(1).maybeSingle()
    if (chat) await supabase.from('messages').insert({
      chat_id: chat.id, sender_id: organizerId, content: `Urgent · ${title}\n${content}`,
      is_system_message: false, is_announcement: true, read_by: [organizerId],
    })
  }

  return { ...data, notified, recipients: everyone.length }
}

// ── Following organizers ──────────────────────────────────────────────────

/** Whether this member follows the organizer, and how many people do. */
export async function getFollowState(organizerId: string, userId?: string | null) {
  const supabase = createSupabaseClient()
  const [count, mine] = await Promise.all([
    supabase.rpc('organizer_follower_count' as never, { target_organizer: organizerId } as never),
    userId ? supabase.from('organizer_follows' as never).select('organizer_id').eq('follower_id', userId).eq('organizer_id', organizerId).maybeSingle() : Promise.resolve({ data: null, error: null }),
  ])
  if (count.error) throw count.error
  return { count: Number(count.data ?? 0), following: !!mine.data }
}

export async function setFollowing(organizerId: string, userId: string, follow: boolean) {
  const table = createSupabaseClient().from('organizer_follows' as never)
  const { error } = follow
    ? await table.insert({ follower_id: userId, organizer_id: organizerId } as never)
    : await table.delete().eq('follower_id', userId).eq('organizer_id', organizerId)
  // Following twice is not an error worth showing.
  if (error && error.code !== '23505') throw error
}

// ── Wilaya alerts ─────────────────────────────────────────────────────────

/** The wilayas this member asked to hear about. */
export async function getWilayaAlerts(userId: string): Promise<number[]> {
  const { data, error } = await createSupabaseClient().from('wilaya_alerts' as never).select('wilaya_id').eq('user_id', userId)
  if (error) throw error
  return ((data ?? []) as { wilaya_id: number }[]).map(row => row.wilaya_id)
}

export async function setWilayaAlert(userId: string, wilayaId: number, on: boolean) {
  const table = createSupabaseClient().from('wilaya_alerts' as never)
  const { error } = on
    ? await table.insert({ user_id: userId, wilaya_id: wilayaId } as never)
    : await table.delete().eq('user_id', userId).eq('wilaya_id', wilayaId)
  if (error && error.code !== '23505') throw error
}
