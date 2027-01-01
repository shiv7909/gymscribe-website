// Generated from Supabase. Do not edit by hand; see README.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      google_play_purchases: {
        Row: {
          auto_renewing: boolean | null
          base_plan_id: string | null
          created_at: string
          expiry_time: string
          gym_profile_id: string
          id: string
          last_verified_at: string
          offer_id: string | null
          order_id: string | null
          plan_id: string | null
          product_id: string
          purchase_token: string
          subscription_state: string
        }
        ComputedFields: never
        Insert: {
          auto_renewing?: boolean | null
          base_plan_id?: string | null
          created_at?: string
          expiry_time: string
          gym_profile_id: string
          id?: string
          last_verified_at?: string
          offer_id?: string | null
          order_id?: string | null
          plan_id?: string | null
          product_id: string
          purchase_token: string
          subscription_state: string
        }
        Update: {
          auto_renewing?: boolean | null
          base_plan_id?: string | null
          created_at?: string
          expiry_time?: string
          gym_profile_id?: string
          id?: string
          last_verified_at?: string
          offer_id?: string | null
          order_id?: string | null
          plan_id?: string | null
          product_id?: string
          purchase_token?: string
          subscription_state?: string
        }
        Relationships: [
          {
            foreignKeyName: "google_play_purchases_gym_profile_id_fkey"
            columns: ["gym_profile_id"]
            isOneToOne: false
            referencedRelation: "gym_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "google_play_purchases_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      gym_membership_plans: {
        Row: {
          created_at: string | null
          description: string | null
          duration_months: number
          gym_profile_id: string
          id: string
          is_active: boolean | null
          plan_name: string
          plan_number: number
          price: number
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          duration_months: number
          gym_profile_id: string
          id?: string
          is_active?: boolean | null
          plan_name: string
          plan_number: number
          price: number
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          duration_months?: number
          gym_profile_id?: string
          id?: string
          is_active?: boolean | null
          plan_name?: string
          plan_number?: number
          price?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gym_membership_plans_gym_profile_id_fkey"
            columns: ["gym_profile_id"]
            isOneToOne: false
            referencedRelation: "gym_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      website_enquiries: {
        Row: {
          created_at: string
          gym_profile_id: string
          id: string
          message: string
          name: string
          phone: string
          plan: string
          status: string
          topic: string
        }
        Insert: never
        Update: { status?: string }
        Relationships: []
      }
      training_marks: {
        Row: {
          day: string
          done: boolean
          gym_profile_id: string
          marked_at: string
          plan_id: string
        }
        Insert: never
        Update: never
        Relationships: [
          {
            foreignKeyName: "training_marks_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "training_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      training_plans: {
        Row: {
          changes: Json
          created_at: string
          end_date: string
          gym_profile_id: string
          id: string
          member_id: string
          name: string
          session_time: string | null
          start_date: string
          stopped_at: string | null
          trainer: string | null
          updated_at: string
          week: Json
          weeks: number
        }
        Insert: never
        Update: never
        Relationships: [
          {
            foreignKeyName: "training_plans_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      gym_websites: {
        Row: {
          color: number
          content: Json
          created_at: string
          gym_profile_id: string
          paid_at: string | null
          slug: string | null
          template: string
          updated_at: string
        }
        Insert: never
        Update: never
        Relationships: []
      }
      gym_profiles: {
        Row: {
          address: string | null
          city: string | null
          created_at: string | null
          email: string
          gym_name: string
          id: string
          invoice_footer_note: string | null
          is_profile_complete: boolean | null
          latitude: number | null
          logo_primary_url: string | null
          logo_secondary_url: string | null
          longitude: number | null
          owner_name: string
          phone: string
          signature_url: string | null
          subscription_expiry_date: string | null
          subscription_start_date: string | null
          subscription_tier: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string | null
          created_at?: string | null
          email: string
          gym_name: string
          id?: string
          invoice_footer_note?: string | null
          is_profile_complete?: boolean | null
          latitude?: number | null
          logo_primary_url?: string | null
          logo_secondary_url?: string | null
          longitude?: number | null
          owner_name: string
          phone: string
          signature_url?: string | null
          subscription_expiry_date?: string | null
          subscription_start_date?: string | null
          subscription_tier?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          address?: string | null
          city?: string | null
          created_at?: string | null
          email?: string
          gym_name?: string
          id?: string
          invoice_footer_note?: string | null
          is_profile_complete?: boolean | null
          latitude?: number | null
          logo_primary_url?: string | null
          logo_secondary_url?: string | null
          longitude?: number | null
          owner_name?: string
          phone?: string
          signature_url?: string | null
          subscription_expiry_date?: string | null
          subscription_start_date?: string | null
          subscription_tier?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      member_payments: {
        Row: {
          amount_paid: number
          created_at: string | null
          gym_profile_id: string
          id: string
          member_id: string
          payment_date: string
          receipt_url: string | null
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          amount_paid: number
          created_at?: string | null
          gym_profile_id: string
          id?: string
          member_id: string
          payment_date?: string
          receipt_url?: string | null
          subscription_id: string
        }
        Update: {
          amount_paid?: number
          created_at?: string | null
          gym_profile_id?: string
          id?: string
          member_id?: string
          payment_date?: string
          receipt_url?: string | null
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_payments_gym_profile_id_fkey"
            columns: ["gym_profile_id"]
            isOneToOne: false
            referencedRelation: "gym_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_payments_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_payments_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "recent_members_feed"
            referencedColumns: ["member_id"]
          },
          {
            foreignKeyName: "member_payments_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "member_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      member_subscriptions: {
        Row: {
          concession_amount: number
          concession_date: string | null
          created_at: string | null
          discount_amount: number | null
          expiry_date: string
          final_amount: number
          gym_plan_id: string | null
          gym_profile_id: string
          id: string
          invoice_url: string | null
          is_active: boolean | null
          kind: string
          member_id: string
          payment_status: string | null
          plan_name: string
          start_date: string
          total_amount: number
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          concession_amount?: number
          concession_date?: string | null
          created_at?: string | null
          discount_amount?: number | null
          expiry_date: string
          final_amount: number
          gym_plan_id?: string | null
          gym_profile_id: string
          id?: string
          invoice_url?: string | null
          is_active?: boolean | null
          kind?: string
          member_id: string
          payment_status?: string | null
          plan_name: string
          start_date: string
          total_amount: number
          updated_at?: string | null
        }
        Update: {
          concession_amount?: number
          concession_date?: string | null
          created_at?: string | null
          discount_amount?: number | null
          expiry_date?: string
          final_amount?: number
          gym_plan_id?: string | null
          gym_profile_id?: string
          id?: string
          invoice_url?: string | null
          is_active?: boolean | null
          kind?: string
          member_id?: string
          payment_status?: string | null
          plan_name?: string
          start_date?: string
          total_amount?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "member_subscriptions_gym_plan_id_fkey"
            columns: ["gym_plan_id"]
            isOneToOne: false
            referencedRelation: "gym_membership_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_subscriptions_gym_profile_id_fkey"
            columns: ["gym_profile_id"]
            isOneToOne: false
            referencedRelation: "gym_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_subscriptions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_subscriptions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "recent_members_feed"
            referencedColumns: ["member_id"]
          },
        ]
      }
      members: {
        Row: {
          address: string | null
          created_at: string | null
          dob: string | null
          gender: string | null
          gym_profile_id: string
          id: string
          name: string
          notes: string | null
          phone: string
          profile_url: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string | null
          dob?: string | null
          gender?: string | null
          gym_profile_id: string
          id?: string
          name: string
          notes?: string | null
          phone: string
          profile_url?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string | null
          dob?: string | null
          gender?: string | null
          gym_profile_id?: string
          id?: string
          name?: string
          notes?: string | null
          phone?: string
          profile_url?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "members_gym_profile_id_fkey"
            columns: ["gym_profile_id"]
            isOneToOne: false
            referencedRelation: "gym_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      message_logs: {
        Row: {
          created_at: string
          error_message: string | null
          gym_profile_id: string
          id: string
          member_id: string
          message_text: string | null
          message_type: string
          occasion_key: string | null
          phone: string | null
          sent_at: string | null
          status: string
          subscription_id: string | null
          whatsapp_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          gym_profile_id: string
          id?: string
          member_id: string
          message_text?: string | null
          message_type: string
          occasion_key?: string | null
          phone?: string | null
          sent_at?: string | null
          status?: string
          subscription_id?: string | null
          whatsapp_message_id?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          gym_profile_id?: string
          id?: string
          member_id?: string
          message_text?: string | null
          message_type?: string
          occasion_key?: string | null
          phone?: string | null
          sent_at?: string | null
          status?: string
          subscription_id?: string | null
          whatsapp_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "message_logs_gym_profile_id_fkey"
            columns: ["gym_profile_id"]
            isOneToOne: false
            referencedRelation: "gym_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_logs_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_logs_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "recent_members_feed"
            referencedColumns: ["member_id"]
          },
          {
            foreignKeyName: "message_logs_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "member_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_payments: {
        Row: {
          amount: number
          created_at: string | null
          gym_profile_id: string
          id: string
          payment_date: string
          payment_method: string | null
          plan_id: string | null
          status: string | null
          transaction_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string | null
          gym_profile_id: string
          id?: string
          payment_date?: string
          payment_method?: string | null
          plan_id?: string | null
          status?: string | null
          transaction_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string | null
          gym_profile_id?: string
          id?: string
          payment_date?: string
          payment_method?: string | null
          plan_id?: string | null
          status?: string | null
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "platform_payments_gym_profile_id_fkey"
            columns: ["gym_profile_id"]
            isOneToOne: false
            referencedRelation: "gym_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_payments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          created_at: string | null
          duration_days: number
          features: Json | null
          google_play_base_plan_id: string | null
          google_play_offer_id: string | null
          google_play_product_id: string | null
          id: string
          is_active: boolean | null
          plan_name: string
          plan_type: string
          price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          duration_days: number
          features?: Json | null
          google_play_base_plan_id?: string | null
          google_play_offer_id?: string | null
          google_play_product_id?: string | null
          id?: string
          is_active?: boolean | null
          plan_name: string
          plan_type: string
          price: number
        }
        Update: {
          created_at?: string | null
          duration_days?: number
          features?: Json | null
          google_play_base_plan_id?: string | null
          google_play_offer_id?: string | null
          google_play_product_id?: string | null
          id?: string
          is_active?: boolean | null
          plan_name?: string
          plan_type?: string
          price?: number
        }
        Relationships: []
      }
      whatsapp_templates: {
        Row: {
          created_at: string | null
          gym_profile_id: string
          id: string
          is_active: boolean | null
          is_default: boolean | null
          language_code: string
          message_text: string
          meta_template_name: string | null
          template_name: string
          template_type: string
          updated_at: string | null
          variable_order: string[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          gym_profile_id: string
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          language_code?: string
          message_text: string
          meta_template_name?: string | null
          template_name: string
          template_type: string
          updated_at?: string | null
          variable_order?: string[]
        }
        Update: {
          created_at?: string | null
          gym_profile_id?: string
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          language_code?: string
          message_text?: string
          meta_template_name?: string | null
          template_name?: string
          template_type?: string
          updated_at?: string | null
          variable_order?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_templates_gym_profile_id_fkey"
            columns: ["gym_profile_id"]
            isOneToOne: false
            referencedRelation: "gym_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      recent_members_feed: {
        Row: {
          expiry_date: string | null
          gym_profile_id: string | null
          member_id: string | null
          member_status: string | null
          message_logged_at: string | null
          message_status: string | null
          message_type: string | null
          name: string | null
          payment_status: string | null
          sent_at: string | null
          status_message: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "members_gym_profile_id_fkey"
            columns: ["gym_profile_id"]
            isOneToOne: false
            referencedRelation: "gym_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      mark_training: { Args: { p_day: string; p_done?: boolean; p_plan_id: string }; Returns: undefined }
      save_training_plan: {
        Args: {
          p_member_id?: string
          p_name: string
          p_plan_id?: string
          p_session_time?: string
          p_start_date: string
          p_trainer?: string
          p_week: Json
          p_weeks: number
        }
        Returns: string
      }
      save_training_week: { Args: { p_number: number; p_plan_id: string; p_week?: Json }; Returns: undefined }
      stop_training: { Args: { p_plan_id: string }; Returns: undefined }
      send_website_enquiry: {
        Args: { p_message?: string; p_name: string; p_phone: string; p_plan?: string; p_slug: string; p_topic?: string }
        Returns: undefined
      }
      get_my_website_offer: { Args: Record<PropertyKey, never>; Returns: Json }
      save_my_website: {
        Args: { p_color: number; p_content?: Json; p_slug: string | null; p_template: string }
        Returns: Json
      }
      add_member: {
        Args: {
          p_address?: string
          p_amount_paid?: number
          p_discount?: number
          p_dob?: string
          p_gender?: string
          p_gym_plan_id: string
          p_name: string
          p_notes?: string
          p_phone: string
          p_photo_url?: string
          p_start_date?: string
        }
        Returns: Json
      }
      apply_google_play_purchase: {
        Args: {
          p_auto_renewing: boolean
          p_base_plan_id: string
          p_expiry: string
          p_gym_profile_id: string
          p_offer_id: string
          p_order_id: string
          p_plan_id: string
          p_product_id: string
          p_purchase_token: string
          p_state: string
        }
        Returns: string
      }
      bulk_add_members: {
        Args: { p_gym_profile_id: string; p_rows: Json }
        Returns: {
          member_id: string
          name: string
          phone: string
          status: string
        }[]
      }
      create_default_whatsapp_templates: {
        Args: { gym_uuid: string }
        Returns: undefined
      }
      create_gym_profile: {
        Args: {
          p_address?: string
          p_gym_name: string
          p_latitude?: number
          p_longitude?: number
          p_owner_name: string
          p_phone: string
        }
        Returns: Json
      }
      current_gym_id: { Args: Record<PropertyKey, never>; Returns: string }
      delete_account: { Args: Record<PropertyKey, never>; Returns: undefined }
      get_app_plans: {
        Args: Record<PropertyKey, never>
        Returns: {
          duration_days: number
          google_play_base_plan_id: string
          google_play_offer_id: string
          google_play_product_id: string
          months: number
          plan_id: string
          plan_name: string
          plan_type: string
          price: number
          price_per_month: number
        }[]
      }
      get_dashboard_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          collected_this_month: number
          expired_members: number
          expiring_in_1_day: number
          expiring_in_2_days: number
          expiring_in_3_days: number
          expiring_in_7_days: number
          expiring_today: number
          inactive_members: number
          inactive_pending: number
          inactive_pending_members: number
          pending_members: number
          running_plan_members: number
          total_members: number
          total_pending: number
        }[]
      }
      get_inactive_members_with_pending: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_paid: number
          expiry_date: string
          member_id: string
          member_name: string
          member_phone: string
          pending_amount: number
          plan_name: string
          subscription_id: string
          total_amount: number
        }[]
      }
      get_member_details: { Args: { p_member_id: string }; Returns: Json }
      get_members_expiring_between: {
        Args: { p_from_days: number; p_to_days: number }
        Returns: {
          days_remaining: number
          expiry_date: string
          member_id: string
          member_name: string
          member_phone: string
          pending_amount: number
          plan_name: string
        }[]
      }
      get_members_expiring_soon: {
        Args: { p_days_ahead?: number }
        Returns: {
          days_remaining: number
          expiry_date: string
          member_id: string
          member_name: string
          member_phone: string
          plan_name: string
        }[]
      }
      get_members_list: {
        Args: {
          p_gender?: string
          p_limit?: number
          p_offset?: number
          p_search?: string
          p_status?: string
        }
        Returns: {
          days_remaining: number
          expiry_date: string
          gender: string
          member_id: string
          member_status: string
          membership_status: string
          name: string
          pending_amount: number
          phone: string
          plan_name: string
          profile_url: string
          start_date: string
          total_count: number
        }[]
      }
      get_members_with_pending_payments: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_paid: number
          expiry_date: string
          member_id: string
          member_name: string
          member_phone: string
          pending_amount: number
          plan_name: string
          subscription_id: string
          total_amount: number
        }[]
      }
      get_my_gym_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          days_left: number
          expiry_date: string
          gym_id: string
          gym_name: string
          has_profile: boolean
          is_expired: boolean
          is_trial: boolean
          plan_duration_days: number
          plan_name: string
          plan_price: number
          start_date: string
          tier: string
        }[]
      }
      get_payments_received: {
        Args: {
          p_from?: string
          p_limit?: number
          p_offset?: number
          p_to?: string
        }
        Returns: {
          amount_paid: number
          member_id: string
          member_name: string
          member_phone: string
          payment_date: string
          payment_id: string
          plan_name: string
          subscription_id: string
          total_amount: number
          total_count: number
        }[]
      }
      get_upcoming_birthdays: {
        Args: { p_days_ahead?: number }
        Returns: {
          date_of_birth: string
          days_until: number
          member_id: string
          member_name: string
          member_phone: string
          next_birthday: string
          turning_age: number
        }[]
      }
      correct_member_payment: {
        Args: { p_amount?: number; p_payment_date?: string; p_payment_id: string; p_remove?: boolean }
        Returns: Json
      }
      correct_membership: {
        Args: { p_discount?: number; p_gym_plan_id?: string; p_start_date?: string; p_subscription_id: string }
        Returns: Json
      }
      undo_renewal: { Args: { p_subscription_id: string }; Returns: Json }
      mark_member_left: {
        Args: {
          p_amount_paid?: number
          p_extra_amount?: number
          p_last_day?: string
          p_member_id: string
        }
        Returns: Json
      }
      normalize_phone: { Args: { p: string }; Returns: string }
      prepare_member_renewal: { Args: { p_member_id: string }; Returns: Json }
      record_member_payment: {
        Args: {
          p_amount: number
          p_payment_date?: string
          p_subscription_id: string
        }
        Returns: Json
      }
      rejoin_member: {
        Args: {
          p_amount_paid?: number
          p_discount?: number
          p_extra_paid: number
          p_gym_plan_id: string
          p_member_id: string
          p_start_date?: string
        }
        Returns: Json
      }
      renew_member: {
        Args: {
          p_allow_pending?: boolean
          p_amount_paid?: number
          p_discount?: number
          p_gym_plan_id: string
          p_member_id: string
          p_start_date?: string
        }
        Returns: Json
      }
      require_active_gym: { Args: Record<PropertyKey, never>; Returns: string }
      search_members: {
        Args: { p_limit?: number; p_offset?: number; p_query: string }
        Returns: {
          days_remaining: number
          expiry_date: string
          gender: string
          member_id: string
          member_status: string
          membership_status: string
          name: string
          pending_amount: number
          phone: string
          plan_name: string
          profile_url: string
          total_count: number
        }[]
      }
      storage_path_is_mine: { Args: { p_name: string }; Returns: boolean }
      sync_google_play_purchase: {
        Args: {
          p_auto_renewing: boolean
          p_expiry: string
          p_purchase_token: string
          p_state: string
          p_voided?: boolean
        }
        Returns: string
      }
      toggle_member_status: {
        Args: { p_member_id: string }
        Returns: {
          address: string | null
          created_at: string | null
          dob: string | null
          gender: string | null
          gym_profile_id: string
          id: string
          name: string
          notes: string | null
          phone: string
          profile_url: string | null
          status: string | null
          updated_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "members"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      try_date: { Args: { p: string }; Returns: string }
      update_gym_details: {
        Args: {
          p_address?: string
          p_gym_name: string
          p_latitude?: number
          p_logo_primary_url?: string
          p_logo_secondary_url?: string
          p_longitude?: number
          p_owner_name: string
          p_phone: string
          p_signature_url?: string
        }
        Returns: {
          address: string | null
          city: string | null
          created_at: string | null
          email: string
          gym_name: string
          id: string
          invoice_footer_note: string | null
          is_profile_complete: boolean | null
          latitude: number | null
          logo_primary_url: string | null
          logo_secondary_url: string | null
          longitude: number | null
          owner_name: string
          phone: string
          signature_url: string | null
          subscription_expiry_date: string | null
          subscription_start_date: string | null
          subscription_tier: string | null
          updated_at: string | null
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "gym_profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_member_details: {
        Args: {
          p_address?: string
          p_dob?: string
          p_gender?: string
          p_member_id: string
          p_name: string
          p_notes?: string
          p_phone: string
          p_profile_url?: string
        }
        Returns: {
          address: string
          created_at: string
          dob: string
          gender: string
          gym_profile_id: string
          id: string
          name: string
          notes: string
          old_profile_url: string
          phone: string
          profile_url: string
          status: string
          updated_at: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
