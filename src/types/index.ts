export type UserRole = 'user' | 'organizer' | 'verified_organizer' | 'admin'
export type EventStatus = 'draft' | 'pending_approval' | 'published' | 'full' | 'closed' | 'cancelled' | 'completed' | 'archived'
export type ParticipantStatus = 'pending' | 'approved' | 'rejected' | 'waitlisted' | 'payment_pending' | 'paid' | 'confirmed' | 'checked_in' | 'cancelled' | 'refunded' | 'no_show'
export type PaymentMethod = 'free' | 'cash' | 'bank_transfer' | 'baridimob' | 'ccp' | 'stripe'
export type PaymentStatus = 'pending' | 'proof_uploaded' | 'confirmed' | 'rejected' | 'refunded'
export type Gender = 'male' | 'female' | 'any'
export type Language = 'fr' | 'ar' | 'en'
export type PricingType = 'free' | 'paid' | 'deposit'
export type OrganizerPlan = 'free' | 'pro'

export interface Profile {
  id: string
  user_id: string
  full_name: string
  username: string
  phone: string | null
  email: string
  city: string | null
  wilaya_id: number | null
  gender: Gender | null
  date_of_birth: string | null
  avatar_url: string | null
  bio: string | null
  languages: string[]
  interests: string[]
  emergency_contact_name: string | null
  emergency_contact_phone: string | null
  instagram: string | null
  facebook: string | null
  role: UserRole
  is_verified: boolean
  is_banned: boolean
  created_at: string
  updated_at: string
}

export interface OrganizerProfile {
  id: string
  user_id: string
  organization_name: string | null
  description: string | null
  website: string | null
  facebook: string | null
  instagram: string | null
  whatsapp: string | null
  plan: OrganizerPlan
  is_verified: boolean
  verification_status: 'pending' | 'approved' | 'rejected'
  verification_docs: string[]
  average_rating: number
  total_events: number
  total_reviews: number
  badge_text: string | null
  commission_rate: number
  created_at: string
  updated_at: string
}

export type PublicOrganizerProfile = Pick<OrganizerProfile,
  'user_id' | 'organization_name' | 'description' | 'website' | 'facebook' | 'instagram' |
  'is_verified' | 'average_rating' | 'total_events' | 'total_reviews' | 'badge_text'>

export type PublicProfile = Pick<Profile,
  'id' | 'user_id' | 'full_name' | 'username' | 'avatar_url' | 'bio' | 'wilaya_id' |
  'languages' | 'interests' | 'role' | 'is_verified' | 'created_at'> & {
    organizer_profile?: PublicOrganizerProfile
    wilaya?: { name_fr: string }
  }

export interface Wilaya {
  id: number
  code: string
  name_fr: string
  name_ar: string
  name_en: string
}

export interface City {
  id: number
  wilaya_id: number
  name_fr: string
  name_ar: string
  name_en: string
}

export interface EventCategory {
  id: number
  slug: string
  name_fr: string
  name_ar: string
  name_en: string
  icon: string
  color: string
  is_active: boolean
}

export interface Event {
  id: string
  organizer_id: string
  category_id: number
  title: string
  slug: string
  description: string
  short_description: string | null
  wilaya_id: number | null
  city_id: number | null
  address: string | null
  meeting_point: string | null
  maps_link: string | null
  is_online: boolean
  online_link: string | null
  start_date: string
  end_date: string
  is_recurring: boolean
  /** DB column name: recurring_rule */
  recurring_rule: string | null
  /** Alias kept for form compatibility */
  recurrence_rule?: string | null
  status: EventStatus
  is_public?: boolean
  is_featured: boolean
  is_sponsored: boolean
  pricing_type: PricingType
  price: number
  deposit_amount: number | null
  payment_methods: string[]
  payment_instructions: string | null
  /** Pay this many hours before the start; null means any time up to the outing. */
  payment_deadline_hours?: number | null
  max_participants: number | null
  current_participants: number
  waitlist_enabled: boolean
  requires_approval: boolean
  gender_restriction: Gender
  min_age: number | null
  max_age: number | null
  is_family_friendly: boolean
  is_women_only: boolean
  requires_emergency_contact: boolean
  what_to_bring: string | null
  rules: string | null
  cancellation_policy: string | null
  safety_notes: string | null
  /** DB column: whats_included */
  whats_included: string | null
  /** Alias kept for form compatibility */
  what_is_included?: string | null
  language: Language
  tags: string[]
  views_count: number
  saves_count: number
  featured_until: string | null
  rejection_reason: string | null
  created_at: string
  updated_at: string
  // Joined fields
  organizer?: PublicProfile
  category?: EventCategory
  wilaya?: Wilaya
  city?: City
  images?: EventImage[]
  social_links?: string[]
  agenda?: AgendaItem[]
}

export interface EventImage {
  id: string
  event_id: string
  url: string
  is_cover: boolean
  order_index: number
  created_at: string
}

export interface AgendaItem {
  id: string
  event_id: string
  title: string
  description: string | null
  /** DB column: time (display time like "09:00") */
  time: string
  /** Aliases for backward compat */
  start_time?: string
  end_time?: string | null
  order_index: number
}

export interface EventParticipant {
  roster_id?: string
  companions?: string[]
  ticket_token: string
  id: string
  event_id: string
  user_id: string
  status: ParticipantStatus
  payment_status: PaymentStatus | null
  payment_method: PaymentMethod | null
  amount_paid: number | null
  notes: string | null
  emergency_contact_name: string | null
  emergency_contact_phone: string | null
  checked_in_at: string | null
  created_at: string
  updated_at: string
  // Joined
  profile?: Profile
  event?: Event
}

export interface Payment {
  id: string
  participant_id: string
  event_id: string
  user_id: string
  amount: number
  currency: string
  payment_method: PaymentMethod
  status: PaymentStatus
  stripe_payment_intent_id: string | null
  created_at: string
  updated_at: string
}

/** A ledger row as organizers see it: recorded by them, or a reviewed proof. */
export interface PaymentEntry extends Payment {
  note: string | null
  recorded_by: string | null
  voided_at: string | null
  void_reason: string | null
  replaces_payment_id: string | null
}

export interface RegistrationExtra {
  id: string
  participant_id: string
  event_id: string
  user_id: string
  label: string
  amount: number
  created_at: string
  removed_at: string | null
}

export type OrganizerEventSummary = Pick<Event, 'id' | 'title' | 'start_date' | 'end_date' | 'status' | 'pricing_type' | 'price'
  | 'deposit_amount' | 'payment_methods' | 'payment_instructions' | 'payment_deadline_hours' | 'max_participants' | 'current_participants'>

/** One registration with what the organizer's payment pages need (get_organizer_registrations). */
export interface OrganizerRegistration extends Omit<EventParticipant, 'event'> {
  event: OrganizerEventSummary
  extras_total: number
  last_reminder_at: string | null
}

export interface PaymentProof {
  id: string
  payment_id: string
  user_id: string
  file_url: string
  notes: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  status: PaymentStatus
  created_at: string
}

export interface Chat {
  id: string
  event_id: string | null
  type: 'direct' | 'group' | 'event' | 'support'
  name: string | null
  created_at: string
}

export interface ChatMember {
  id: string
  chat_id: string
  user_id: string
  is_muted: boolean
  joined_at: string
  last_read_at: string | null
}

export interface Message {
  id: string
  chat_id: string
  sender_id: string
  content: string
  image_url: string | null
  is_system_message: boolean
  is_announcement: boolean
  read_by: string[]
  created_at: string
  // Joined
  sender?: PublicProfile
}

export interface Notification {
  id: string
  user_id: string
  type: NotificationType
  title: string
  body: string
  data: Record<string, unknown>
  is_read: boolean
  created_at: string
}

export type NotificationType =
  | 'event_approved'
  | 'join_request_approved'
  | 'join_request_rejected'
  | 'payment_confirmed'
  | 'event_reminder'
  | 'event_cancelled'
  | 'new_message'
  | 'organizer_announcement'
  | 'waitlist_available'
  | 'review_request'
  | 'admin_warning'
  | 'new_participant'
  | 'registration_received'
  | 'followed_organizer_published'
  | 'event_updated'
  | 'urgent_announcement'
  | 'wilaya_new_event'
  | 'payment_reminder'
  | 'new_review'
  | 'event_rejected'

export interface Review {
  id: string
  event_id: string
  reviewer_id: string
  reviewee_id: string
  rating: number
  comment: string | null
  tags: string[]
  is_organizer_review: boolean
  created_at: string
  updated_at?: string | null
  // Joined
  reviewer?: PublicProfile
  event_title?: string
  reviewee?: Profile
  event?: Event
}

export interface Report {
  id: string
  reporter_id: string
  event_id: string | null
  user_id: string | null
  message_id: string | null
  reason: string
  description: string | null
  status: 'pending' | 'reviewed' | 'resolved' | 'dismissed'
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
}

export interface SavedEvent {
  id: string
  user_id: string
  event_id: string
  created_at: string
  event?: Event
}

export interface EventAnnouncement {
  id: string
  event_id: string
  organizer_id: string
  title: string
  content: string
  created_at: string
}

export interface AdminAction {
  id: string
  admin_id: string
  action_type: string
  target_type: 'user' | 'event' | 'organizer' | 'report'
  target_id: string
  reason: string | null
  metadata: Record<string, unknown>
  created_at: string
}

export interface UserBlock {
  id: string
  blocker_id: string
  blocked_id: string
  created_at: string
}

export interface PlatformSetting {
  id: string
  key: string
  value: string
  description: string | null
  updated_at: string
}

export interface OrganizerSubscriptionPlan {
  id: string
  name: string
  slug: 'free' | 'pro'
  price_monthly: number
  price_yearly: number
  features: string[]
  max_events_per_month: number | null
  commission_rate: number
  can_publish_directly: boolean
  has_analytics: boolean
  has_featured_placement: boolean
}

// UI types
export interface FilterState {
  search: string
  wilaya_id: number | null
  city_id: number | null
  category_id: number | null
  date_from: string | null
  date_to: string | null
  is_free: boolean | null
  gender: Gender | null
  is_family_friendly: boolean | null
  is_online: boolean | null
  verified_only: boolean
  available_only: boolean
  language: Language | null
  sort: 'newest' | 'popular' | 'nearest' | 'cheapest' | 'date'
  view: 'grid' | 'list' | 'map'
}

export interface CreateEventFormData {
  // Step 1
  title: string
  category_id: number
  description: string
  images: File[]
  existing_images?: EventImage[]
  social_links?: string[]
  is_public: boolean
  language: Language
  // Step 2
  start_date: string
  end_date: string
  is_recurring: boolean
  recurrence_rule: string
  agenda: Omit<AgendaItem, 'id' | 'event_id'>[]
  // Step 3
  wilaya_id: number | null
  city_id: number | null
  address: string
  meeting_point: string
  maps_link: string
  is_online: boolean
  online_link: string
  // Step 4
  pricing_type: PricingType
  price: number
  deposit_amount: number
  payment_methods: PaymentMethod[]
  payment_instructions: string
  payment_deadline_hours: number | null
  max_participants: number | null
  waitlist_enabled: boolean
  // Step 5
  min_age: number | null
  max_age: number | null
  gender_restriction: Gender
  is_family_friendly: boolean
  is_women_only: boolean
  requires_approval: boolean
  requires_emergency_contact: boolean
  what_to_bring: string
  rules: string
  cancellation_policy: string
  safety_notes: string
  what_is_included: string
}
