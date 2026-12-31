// Supabase database types
// Replace with auto-generated: npx supabase gen types typescript --project-id YOUR_PROJECT_ID > src/types/database.ts

export type OrganizerAccessRequest = {
  id: string
  user_id: string
  full_name: string
  phone: string
  message: string
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
  updated_at: string
  reviewed_at: string | null
  reviewed_by: string | null
  contacted_at: string | null
  review_note: string | null
}

export type NotificationPreferences = { user_id: string; messages: boolean; reminders: boolean; announcements: boolean; push_enabled: boolean }
export type RefundRequest = { id: string; participant_id: string; event_id: string; user_id: string; status: 'pending' | 'resolved'; resolution_note: string | null; created_at: string; resolved_at: string | null }
export type RuntimeError = { id: string; reporter: string | null; error_code: string; page: string; bucket: string; occurrences: number; first_seen: string; last_seen: string }
export type PushSubscriptionRow = { id: string; user_id: string; endpoint: string; p256dh: string; auth_key: string; created_at: string }
export type NativePushTokenRow = { id: string; user_id: string; token: string; platform: 'ios'; environment: 'production' | 'sandbox'; created_at: string; last_seen_at: string }
export type RegistrationExtraRow = { id: string; participant_id: string; event_id: string; user_id: string; label: string; amount: number; created_by: string | null; created_at: string; removed_at: string | null }
export type PaymentReminderLogRow = { id: string; participant_id: string; sent_by: string | null; sent_at: string }
export type PushJob = { id: string; notification_id: string; user_id: string; attempts: number; locked_at: string | null; completed_at: string | null; created_at: string }
type FeatureTable<Row> = { Row: Row; Insert: never; Update: Partial<Row>; Relationships: [] }

export type Database = {
  public: {
    Tables: {
      notification_preferences: FeatureTable<NotificationPreferences>
      refund_requests: FeatureTable<RefundRequest>
      runtime_errors: FeatureTable<RuntimeError>
      push_subscriptions: FeatureTable<PushSubscriptionRow>
      native_push_tokens: FeatureTable<NativePushTokenRow>
      push_jobs: FeatureTable<PushJob>
      registration_extras: FeatureTable<RegistrationExtraRow>
      payment_reminder_log: FeatureTable<PaymentReminderLogRow>
      organizer_access_requests: {
        Row: OrganizerAccessRequest
        Insert: never
        Update: never
        Relationships: []
      }
      profiles: {
        Row: {
          id: string
          user_id: string
          full_name: string
          username: string | null
          phone: string | null
          email: string
          city: string | null
          wilaya_id: number | null
          gender: string | null
          date_of_birth: string | null
          avatar_url: string | null
          bio: string | null
          languages: string[]
          interests: string[]
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          instagram: string | null
          facebook: string | null
          role: string
          is_verified: boolean
          is_banned: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          full_name: string
          username?: string | null
          phone?: string | null
          email: string
          city?: string | null
          wilaya_id?: number | null
          gender?: string | null
          date_of_birth?: string | null
          avatar_url?: string | null
          bio?: string | null
          languages?: string[]
          interests?: string[]
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          instagram?: string | null
          facebook?: string | null
          role?: string
          is_verified?: boolean
          is_banned?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          full_name?: string
          username?: string | null
          phone?: string | null
          email?: string
          city?: string | null
          wilaya_id?: number | null
          gender?: string | null
          date_of_birth?: string | null
          avatar_url?: string | null
          bio?: string | null
          languages?: string[]
          interests?: string[]
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          instagram?: string | null
          facebook?: string | null
          role?: string
          is_verified?: boolean
          is_banned?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      organizer_profiles: {
        Row: {
          id: string
          user_id: string
          organization_name: string | null
          organization_description: string | null
          website: string | null
          facebook: string | null
          instagram: string | null
          is_verified: boolean
          verification_status: string
          verification_docs: string[]
          average_rating: number
          total_events: number
          total_reviews: number
          plan: string
          commission_rate: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          organization_name?: string | null
          organization_description?: string | null
          website?: string | null
          facebook?: string | null
          instagram?: string | null
          is_verified?: boolean
          verification_status?: string
          verification_docs?: string[]
          average_rating?: number
          total_events?: number
          total_reviews?: number
          plan?: string
          commission_rate?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          organization_name?: string | null
          organization_description?: string | null
          website?: string | null
          facebook?: string | null
          instagram?: string | null
          is_verified?: boolean
          verification_status?: string
          verification_docs?: string[]
          average_rating?: number
          total_events?: number
          total_reviews?: number
          plan?: string
          commission_rate?: number
          updated_at?: string
        }
        Relationships: []
      }
      wilayas: {
        Row: {
          id: number
          code: string
          name_fr: string
          name_ar: string
          name_en: string
        }
        Insert: {
          id?: number
          code: string
          name_fr: string
          name_ar: string
          name_en: string
        }
        Update: {
          id?: number
          code?: string
          name_fr?: string
          name_ar?: string
          name_en?: string
        }
        Relationships: []
      }
      cities: {
        Row: {
          id: number
          wilaya_id: number
          name_fr: string
          name_ar: string
        }
        Insert: {
          id?: number
          wilaya_id: number
          name_fr: string
          name_ar: string
        }
        Update: {
          id?: number
          wilaya_id?: number
          name_fr?: string
          name_ar?: string
        }
        Relationships: []
      }
      event_categories: {
        Row: {
          id: number
          slug: string
          name_fr: string
          name_ar: string
          name_en: string
          icon: string
          color: string
          is_active: boolean
        }
        Insert: {
          id?: number
          slug: string
          name_fr: string
          name_ar: string
          name_en: string
          icon: string
          color: string
          is_active?: boolean
        }
        Update: {
          id?: number
          slug?: string
          name_fr?: string
          name_ar?: string
          name_en?: string
          icon?: string
          color?: string
          is_active?: boolean
        }
        Relationships: []
      }
      events: {
        Row: {
          social_links: string[]
          is_public: boolean
          id: string
          organizer_id: string
          category_id: number
          title: string
          slug: string
          description: string
          short_description: string | null
          language: string
          status: string
          is_featured: boolean
          is_sponsored: boolean
          is_online: boolean
          online_link: string | null
          wilaya_id: number | null
          city_id: number | null
          address: string | null
          meeting_point: string | null
          maps_link: string | null
          start_date: string
          end_date: string
          is_recurring: boolean
          recurrence_rule: string | null
          pricing_type: string
          price: number
          deposit_amount: number | null
          payment_methods: string[]
          payment_instructions: string | null
          max_participants: number | null
          current_participants: number
          waitlist_enabled: boolean
          requires_approval: boolean
          gender_restriction: string
          min_age: number | null
          max_age: number | null
          is_family_friendly: boolean
          is_women_only: boolean
          requires_emergency_contact: boolean
          what_to_bring: string | null
          rules: string | null
          cancellation_policy: string | null
          safety_notes: string | null
          what_is_included: string | null
          tags: string[]
          views_count: number
          saves_count: number
          featured_until: string | null
          rejection_reason: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          is_public?: boolean
          id?: string
          organizer_id: string
          category_id: number
          title: string
          slug?: string
          description: string
          short_description?: string | null
          social_links?: string[]
          language?: string
          status?: string
          is_featured?: boolean
          is_sponsored?: boolean
          is_online?: boolean
          online_link?: string | null
          wilaya_id?: number | null
          city_id?: number | null
          address?: string | null
          meeting_point?: string | null
          maps_link?: string | null
          start_date: string
          end_date: string
          is_recurring?: boolean
          recurrence_rule?: string | null
          pricing_type?: string
          price?: number
          deposit_amount?: number | null
          payment_methods?: string[]
          payment_instructions?: string | null
          max_participants?: number | null
          current_participants?: number
          waitlist_enabled?: boolean
          requires_approval?: boolean
          gender_restriction?: string
          min_age?: number | null
          max_age?: number | null
          is_family_friendly?: boolean
          is_women_only?: boolean
          requires_emergency_contact?: boolean
          what_to_bring?: string | null
          rules?: string | null
          cancellation_policy?: string | null
          safety_notes?: string | null
          what_is_included?: string | null
          tags?: string[]
          views_count?: number
          saves_count?: number
          featured_until?: string | null
          rejection_reason?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          is_public?: boolean
          id?: string
          organizer_id?: string
          category_id?: number
          title?: string
          slug?: string
          description?: string
          social_links?: string[]
          short_description?: string | null
          language?: string
          status?: string
          is_featured?: boolean
          is_sponsored?: boolean
          is_online?: boolean
          online_link?: string | null
          wilaya_id?: number | null
          city_id?: number | null
          address?: string | null
          meeting_point?: string | null
          maps_link?: string | null
          start_date?: string
          end_date?: string
          is_recurring?: boolean
          recurrence_rule?: string | null
          pricing_type?: string
          price?: number
          deposit_amount?: number | null
          payment_methods?: string[]
          payment_instructions?: string | null
          max_participants?: number | null
          current_participants?: number
          waitlist_enabled?: boolean
          requires_approval?: boolean
          gender_restriction?: string
          min_age?: number | null
          max_age?: number | null
          is_family_friendly?: boolean
          is_women_only?: boolean
          requires_emergency_contact?: boolean
          what_to_bring?: string | null
          rules?: string | null
          cancellation_policy?: string | null
          safety_notes?: string | null
          what_is_included?: string | null
          tags?: string[]
          views_count?: number
          saves_count?: number
          featured_until?: string | null
          rejection_reason?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      event_images: {
        Row: {
          id: string
          event_id: string
          url: string
          is_cover: boolean
          order_index: number
          created_at: string
        }
        Insert: {
          id?: string
          event_id: string
          url: string
          is_cover?: boolean
          order_index?: number
          created_at?: string
        }
        Update: {
          id?: string
          event_id?: string
          url?: string
          is_cover?: boolean
          order_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "event_images_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          }
        ]
      }
      event_agenda_items: {
        Row: {
          id: string
          event_id: string
          start_time: string
          end_time: string | null
          title: string
          description: string | null
          order_index: number
        }
        Insert: {
          id?: string
          event_id: string
          start_time: string
          end_time?: string | null
          title: string
          description?: string | null
          order_index?: number
        }
        Update: {
          id?: string
          event_id?: string
          start_time?: string
          end_time?: string | null
          title?: string
          description?: string | null
          order_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "event_agenda_items_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          }
        ]
      }
      event_participants: {
        Row: {
          companions: string[]
          roster_id: string
          ticket_token: string
          amount_paid: number | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          id: string
          event_id: string
          user_id: string
          status: string
          payment_status: string
          payment_method: string | null
          notes: string | null
          checked_in_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          companions?: string[]
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          id?: string
          event_id: string
          user_id: string
          status?: string
          payment_status?: string
          payment_method?: string | null
          notes?: string | null
          checked_in_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          id?: string
          event_id?: string
          user_id?: string
          status?: string
          payment_status?: string
          payment_method?: string | null
          notes?: string | null
          checked_in_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          id: string
          user_id: string
          event_id: string
          participant_id: string
          amount: number
          currency: string
          payment_method: string
          status: string
          reference: string | null
          notes: string | null
          confirmed_by: string | null
          confirmed_at: string | null
          note: string | null
          recorded_by: string | null
          voided_at: string | null
          voided_by: string | null
          void_reason: string | null
          replaces_payment_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          event_id: string
          participant_id: string
          amount: number
          currency?: string
          payment_method: string
          status?: string
          reference?: string | null
          notes?: string | null
          confirmed_by?: string | null
          confirmed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          event_id?: string
          participant_id?: string
          amount?: number
          currency?: string
          payment_method?: string
          status?: string
          reference?: string | null
          notes?: string | null
          confirmed_by?: string | null
          confirmed_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      payment_proofs: {
        Row: {
          id: string
          payment_id: string
          user_id: string
          file_url: string
          notes: string | null
          reviewed_by: string | null
          reviewed_at: string | null
          status: string
          created_at: string
        }
        Insert: {
          id?: string
          payment_id: string
          user_id: string
          file_url: string
          notes?: string | null
          reviewed_by?: string | null
          reviewed_at?: string | null
          status?: string
          created_at?: string
        }
        Update: {
          id?: string
          payment_id?: string
          user_id?: string
          file_url?: string
          notes?: string | null
          reviewed_by?: string | null
          reviewed_at?: string | null
          status?: string
        }
        Relationships: []
      }
      chats: {
        Row: {
          id: string
          event_id: string | null
          type: string
          name: string | null
          created_at: string
        }
        Insert: {
          id?: string
          event_id?: string | null
          type?: string
          name?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          event_id?: string | null
          type?: string
          name?: string | null
        }
        Relationships: []
      }
      chat_members: {
        Row: {
          id: string
          chat_id: string
          user_id: string
          is_muted: boolean
          joined_at: string
          last_read_at: string | null
        }
        Insert: {
          id?: string
          chat_id: string
          user_id: string
          is_muted?: boolean
          joined_at?: string
          last_read_at?: string | null
        }
        Update: {
          is_muted?: boolean
          last_read_at?: string | null
        }
        Relationships: []
      }
      messages: {
        Row: {
          id: string
          chat_id: string
          sender_id: string
          content: string
          image_url: string | null
          is_system_message: boolean
          is_announcement: boolean
          read_by: string[]
          created_at: string
        }
        Insert: {
          id?: string
          chat_id: string
          sender_id: string
          content: string
          image_url?: string | null
          is_system_message?: boolean
          is_announcement?: boolean
          read_by?: string[]
          created_at?: string
        }
        Update: {
          id?: string
          chat_id?: string
          sender_id?: string
          content?: string
          image_url?: string | null
          is_system_message?: boolean
          is_announcement?: boolean
          read_by?: string[]
        }
        Relationships: []
      }
      notifications: {
        Row: {
          id: string
          user_id: string
          type: string
          title: string
          body: string
          data: Record<string, unknown>
          is_read: boolean
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          type: string
          title: string
          body: string
          data?: Record<string, unknown>
          is_read?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          type?: string
          title?: string
          body?: string
          data?: Record<string, unknown>
          is_read?: boolean
        }
        Relationships: []
      }
      reviews: {
        Row: {
          id: string
          event_id: string
          reviewer_id: string
          reviewee_id: string
          rating: number
          comment: string | null
          tags: string[]
          is_organizer_review: boolean
          created_at: string
          updated_at: string | null
        }
        Insert: {
          id?: string
          event_id: string
          reviewer_id: string
          reviewee_id: string
          rating: number
          comment?: string | null
          tags?: string[]
          is_organizer_review?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          event_id?: string
          reviewer_id?: string
          reviewee_id?: string
          rating?: number
          comment?: string | null
          tags?: string[]
          is_organizer_review?: boolean
        }
        Relationships: []
      }
      reports: {
        Row: {
          id: string
          reporter_id: string
          event_id: string | null
          user_id: string | null
          message_id: string | null
          reason: string
          description: string | null
          status: string
          reviewed_by: string | null
          reviewed_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          reporter_id: string
          event_id?: string | null
          user_id?: string | null
          message_id?: string | null
          reason: string
          description?: string | null
          status?: string
          reviewed_by?: string | null
          reviewed_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          reporter_id?: string
          event_id?: string | null
          user_id?: string | null
          message_id?: string | null
          reason?: string
          description?: string | null
          status?: string
          reviewed_by?: string | null
          reviewed_at?: string | null
        }
        Relationships: []
      }
      saved_events: {
        Row: {
          id: string
          user_id: string
          event_id: string
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          event_id: string
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          event_id?: string
        }
        Relationships: []
      }
      event_announcements: {
        Row: {
          id: string
          event_id: string
          organizer_id: string
          title: string
          content: string
          created_at: string
        }
        Insert: {
          id?: string
          event_id: string
          organizer_id: string
          title: string
          content: string
          created_at?: string
        }
        Update: {
          id?: string
          event_id?: string
          organizer_id?: string
          title?: string
          content?: string
        }
        Relationships: []
      }
      checkins: {
        Row: {
          id: string
          event_id: string
          participant_id: string
          checked_in_by: string
          created_at: string
        }
        Insert: {
          id?: string
          event_id: string
          participant_id: string
          checked_in_by: string
          created_at?: string
        }
        Update: {
          id?: string
          event_id?: string
          participant_id?: string
          checked_in_by?: string
        }
        Relationships: []
      }
      admin_actions: {
        Row: {
          id: string
          admin_id: string
          action_type: string
          target_type: string
          target_id: string
          reason: string | null
          metadata: Record<string, unknown>
          created_at: string
        }
        Insert: {
          id?: string
          admin_id: string
          action_type: string
          target_type: string
          target_id: string
          reason?: string | null
          metadata?: Record<string, unknown>
          created_at?: string
        }
        Update: {
          id?: string
          admin_id?: string
          action_type?: string
          target_type?: string
          target_id?: string
          metadata?: Record<string, unknown>
        }
        Relationships: []
      }
      user_blocks: {
        Row: {
          id: string
          blocker_id: string
          blocked_id: string
          created_at: string
        }
        Insert: {
          id?: string
          blocker_id: string
          blocked_id: string
          created_at?: string
        }
        Update: {
          id?: string
          blocker_id?: string
          blocked_id?: string
        }
        Relationships: []
      }
      platform_settings: {
        Row: {
          id: string
          key: string
          value: string
          updated_at: string
        }
        Insert: {
          id?: string
          key: string
          value: string
          updated_at?: string
        }
        Update: {
          id?: string
          key?: string
          value?: string
          updated_at?: string
        }
        Relationships: []
      }
      organizer_subscription_plans: {
        Row: {
          id: string
          name: string
          slug: string
          price_monthly: number
          max_events_per_month: number | null
          commission_rate: number
          features: string[]
          is_active: boolean
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
          price_monthly: number
          max_events_per_month?: number | null
          commission_rate: number
          features?: string[]
          is_active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          price_monthly?: number
          max_events_per_month?: number | null
          commission_rate?: number
          features?: string[]
          is_active?: boolean
        }
        Relationships: []
      }
    }
    Views: {
      public_profiles: {
        Row: Pick<Database['public']['Tables']['profiles']['Row'],
          'id' | 'user_id' | 'full_name' | 'username' | 'avatar_url' | 'bio' | 'wilaya_id' |
          'languages' | 'interests' | 'role' | 'is_verified' | 'created_at'>
        Relationships: []
      }
      public_organizer_profiles: {
        Row: {
          user_id: string
          organization_name: string | null
          description: string | null
          website: string | null
          facebook: string | null
          instagram: string | null
          is_verified: boolean
          average_rating: number
          total_events: number
          total_reviews: number
          badge_text: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      featured_ids: { Args: Record<never, never>; Returns: string[] }
      delete_my_account: { Args: Record<never, never>; Returns: { bucket: string; name: string }[] }
      billing: { Args: { action: string; item?: string; ref?: string; target?: string }; Returns: import('@/lib/billing').Billing }
      save_notification_preferences: { Args: { messages_enabled: boolean; reminders_enabled: boolean; announcements_enabled: boolean; enable_push: boolean }; Returns: undefined }
      cancel_registration: { Args: { registration_id: string; request_refund?: boolean }; Returns: Database['public']['Tables']['event_participants']['Row'] }
      resolve_refund_request: { Args: { target_request: string; resolution: string }; Returns: undefined }
      admin_review_event: { Args: { target_event: string; decision: string; reason?: string }; Returns: string }
      check_in_ticket: { Args: { target_event: string; token: string }; Returns: { participant_id: string; full_name: string; already_checked_in: boolean; checked_in_at: string } }
      register_push_subscription: { Args: { push_endpoint: string; public_key: string; auth_secret: string }; Returns: undefined }
      register_native_push_token: { Args: { device_token: string; apns_environment?: string }; Returns: undefined }
      unregister_native_push_token: { Args: { device_token: string }; Returns: undefined }
      claim_push_jobs: { Args: Record<PropertyKey, never>; Returns: PushJob[] }
      queue_event_reminders: { Args: Record<PropertyKey, never>; Returns: number }
      record_runtime_error: { Args: { code: string; page_path: string }; Returns: undefined }
      request_organizer_access: {
        Args: { contact_phone: string; request_message: string }
        Returns: OrganizerAccessRequest
      }
      review_organizer_access: {
        Args: { request_id: string; approve: boolean; contacted: boolean; note?: string }
        Returns: undefined
      }
      get_event_participants: {
        Args: { target_event: string }
        Returns: unknown
      }
      submit_payment_proof: {
        Args: { participant_id: string; object_path: string; proof_notes?: string }
        Returns: string
      }
      review_payment: {
        Args: { registration_id: string; accepted: boolean }
        Returns: Database['public']['Tables']['event_participants']['Row']
      }
      record_payment: { Args: { registration_id: string; amount: number; method: string; note?: string | null }; Returns: Database['public']['Tables']['payments']['Row'] }
      correct_payment: { Args: { payment_id: string; amount: number; method: string; note?: string | null }; Returns: Database['public']['Tables']['payments']['Row'] }
      void_payment: { Args: { payment_id: string; reason?: string | null }; Returns: undefined }
      add_registration_extra: { Args: { registration_id: string; label: string; amount: number }; Returns: RegistrationExtraRow }
      remove_registration_extra: { Args: { extra_id: string }; Returns: undefined }
      send_payment_reminder: { Args: { registration_id: string }; Returns: undefined }
      send_payment_reminders: { Args: { target_event: string }; Returns: { sent: number; skipped: number } }
      message_participant: { Args: { registration: string; body_text: string }; Returns: string }
      my_bus_assignments: {
        Args: { target_event: string }
        Returns: { position: number; name: string; busId: string | null; busName: string | null; leadId: string | null; leadName: string | null; isLead: boolean }[]
      }
      message_bus_lead: {
        Args: { target_event: string; target_bus: string; expected_lead: string; body_text: string }
        Returns: string
      }
      my_trip_bus: { Args: { target_event: string }; Returns: { id: string; name: string } | null }
      bus_checklist: { Args: { target_event: string; target_bus: string; draft?: import("../lib/trip-day").TripDraft }; Returns: import("../lib/trip-day").Trip }
      trip_day: { Args: { target_event: string; draft?: import("../lib/trip-day").TripDraft }; Returns: import("../lib/trip-day").Trip }
      roll_call: {
        Args: { target_event: string; expected?: string; person?: string; mark?: boolean }
        Returns: { revision: string; present: string[]; people: { id: string; name: string; withName: string | null }[] }
      }
      get_organizer_registrations: { Args: { target_event?: string }; Returns: unknown }
      is_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_organizer_or_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
