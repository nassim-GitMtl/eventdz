// Supabase database types
// Replace with auto-generated: npx supabase gen types typescript --project-id YOUR_PROJECT_ID > src/types/database.ts

export type Database = {
  public: {
    Tables: {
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
          id?: string
          organizer_id: string
          category_id: number
          title: string
          slug?: string
          description: string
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
          id?: string
          organizer_id?: string
          category_id?: number
          title?: string
          slug?: string
          description?: string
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
          storage_path: string
          is_cover: boolean
          order_index: number
          created_at: string
        }
        Insert: {
          id?: string
          event_id: string
          url: string
          storage_path: string
          is_cover?: boolean
          order_index?: number
          created_at?: string
        }
        Update: {
          id?: string
          event_id?: string
          url?: string
          storage_path?: string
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
          time: string
          title: string
          description: string | null
          order_index: number
        }
        Insert: {
          id?: string
          event_id: string
          time: string
          title: string
          description?: string | null
          order_index?: number
        }
        Update: {
          id?: string
          event_id?: string
          time?: string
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
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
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
          url: string
          storage_path: string
          notes: string | null
          reviewed_by: string | null
          reviewed_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          payment_id: string
          url: string
          storage_path: string
          notes?: string | null
          reviewed_by?: string | null
          reviewed_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          payment_id?: string
          url?: string
          storage_path?: string
          notes?: string | null
          reviewed_by?: string | null
          reviewed_at?: string | null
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
          joined_at: string
          last_read_at: string | null
        }
        Insert: {
          id?: string
          chat_id: string
          user_id: string
          joined_at?: string
          last_read_at?: string | null
        }
        Update: {
          id?: string
          chat_id?: string
          user_id?: string
          joined_at?: string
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
          comment: string
          tags: string[]
          is_organizer_review: boolean
          created_at: string
        }
        Insert: {
          id?: string
          event_id: string
          reviewer_id: string
          reviewee_id: string
          rating: number
          comment: string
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
          comment?: string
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
          metadata: Record<string, unknown>
          created_at: string
        }
        Insert: {
          id?: string
          admin_id: string
          action_type: string
          target_type: string
          target_id: string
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
    Views: Record<string, never>
    Functions: {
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
