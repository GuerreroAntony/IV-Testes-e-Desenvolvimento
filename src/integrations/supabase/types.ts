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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      access_control: {
        Row: {
          created_at: string
          id: string
          is_enabled: boolean
          password_hash: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_enabled?: boolean
          password_hash: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_enabled?: boolean
          password_hash?: string
          updated_at?: string
        }
        Relationships: []
      }
      activity_logs: {
        Row: {
          created_at: string
          event_type: Database["public"]["Enums"]["event_type"]
          id: string
          influencer_id: string | null
          message: string | null
          payload: Json | null
        }
        Insert: {
          created_at?: string
          event_type: Database["public"]["Enums"]["event_type"]
          id?: string
          influencer_id?: string | null
          message?: string | null
          payload?: Json | null
        }
        Update: {
          created_at?: string
          event_type?: Database["public"]["Enums"]["event_type"]
          id?: string
          influencer_id?: string | null
          message?: string | null
          payload?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_logs_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "activity_logs_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_feature_flags: {
        Row: {
          created_at: string
          description: string | null
          enabled: boolean
          flag_key: string
          id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          enabled?: boolean
          flag_key: string
          id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          enabled?: boolean
          flag_key?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_user_roles: {
        Row: {
          created_at: string
          id: string
          role: string
          updated_at: string
          user_email: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: string
          updated_at?: string
          user_email: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          updated_at?: string
          user_email?: string
        }
        Relationships: []
      }
      analytics_sync_queue: {
        Row: {
          attempts: number
          created_at: string
          id: string
          influencer_id: string
          last_error: string | null
          reason: string
          run_at: string
          run_at_bucket: string
          status: string
          updated_at: string
        }
        Insert: {
          attempts?: number
          created_at?: string
          id?: string
          influencer_id: string
          last_error?: string | null
          reason?: string
          run_at: string
          run_at_bucket?: string
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          id?: string
          influencer_id?: string
          last_error?: string | null
          reason?: string
          run_at?: string
          run_at_bucket?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "analytics_sync_queue_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "analytics_sync_queue_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      angelica_daily_outbox: {
        Row: {
          created_at: string
          date: string
          id: string
          last_error: string | null
          payload: Json
          status: string
        }
        Insert: {
          created_at?: string
          date: string
          id?: string
          last_error?: string | null
          payload: Json
          status?: string
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          last_error?: string | null
          payload?: Json
          status?: string
        }
        Relationships: []
      }
      angelica_system_identity: {
        Row: {
          created_at: string
          handle: string
          id: string
          influencer_id: string
        }
        Insert: {
          created_at?: string
          handle: string
          id?: string
          influencer_id: string
        }
        Update: {
          created_at?: string
          handle?: string
          id?: string
          influencer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "angelica_system_identity_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "angelica_system_identity_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      auth_sessions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          ip_hint: string | null
          last_seen_at: string
          session_token_hash: string
          user_agent_hint: string | null
          user_email: string | null
        }
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          ip_hint?: string | null
          last_seen_at?: string
          session_token_hash: string
          user_agent_hint?: string | null
          user_email?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          ip_hint?: string | null
          last_seen_at?: string
          session_token_hash?: string
          user_agent_hint?: string | null
          user_email?: string | null
        }
        Relationships: []
      }
      b2c_credit_transactions: {
        Row: {
          amount: number
          balance_after: number
          campaign_id: string | null
          cost_breakdown: Json | null
          created_at: string
          description: string
          id: string
          transaction_type: string
          user_id: string | null
        }
        Insert: {
          amount: number
          balance_after: number
          campaign_id?: string | null
          cost_breakdown?: Json | null
          created_at?: string
          description: string
          id?: string
          transaction_type: string
          user_id?: string | null
        }
        Update: {
          amount?: number
          balance_after?: number
          campaign_id?: string | null
          cost_breakdown?: Json | null
          created_at?: string
          description?: string
          id?: string
          transaction_type?: string
          user_id?: string | null
        }
        Relationships: []
      }
      brand_clients: {
        Row: {
          contact_email: string
          contact_name: string | null
          created_at: string | null
          id: string
          legal_name: string | null
          logo_url: string | null
          name: string
          notes: string | null
          status: Database["public"]["Enums"]["brand_client_status"] | null
          updated_at: string | null
          user_id: string | null
          whatsapp: string | null
        }
        Insert: {
          contact_email: string
          contact_name?: string | null
          created_at?: string | null
          id?: string
          legal_name?: string | null
          logo_url?: string | null
          name: string
          notes?: string | null
          status?: Database["public"]["Enums"]["brand_client_status"] | null
          updated_at?: string | null
          user_id?: string | null
          whatsapp?: string | null
        }
        Update: {
          contact_email?: string
          contact_name?: string | null
          created_at?: string | null
          id?: string
          legal_name?: string | null
          logo_url?: string | null
          name?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["brand_client_status"] | null
          updated_at?: string | null
          user_id?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      brand_credits_ledger: {
        Row: {
          brand_client_id: string
          created_at: string | null
          credit_type: Database["public"]["Enums"]["brand_credit_type"]
          cycle_key: string
          delta: number
          id: string
          reason: string
          ref_id: string | null
          ref_table: string | null
          subscription_id: string | null
        }
        Insert: {
          brand_client_id: string
          created_at?: string | null
          credit_type: Database["public"]["Enums"]["brand_credit_type"]
          cycle_key: string
          delta: number
          id?: string
          reason: string
          ref_id?: string | null
          ref_table?: string | null
          subscription_id?: string | null
        }
        Update: {
          brand_client_id?: string
          created_at?: string | null
          credit_type?: Database["public"]["Enums"]["brand_credit_type"]
          cycle_key?: string
          delta?: number
          id?: string
          reason?: string
          ref_id?: string | null
          ref_table?: string | null
          subscription_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "brand_credits_ledger_brand_client_id_fkey"
            columns: ["brand_client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brand_credits_ledger_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "brand_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_feature_flags: {
        Row: {
          brand_client_id: string
          created_at: string
          enabled: boolean
          flag_key: string
          id: string
          updated_at: string
        }
        Insert: {
          brand_client_id: string
          created_at?: string
          enabled?: boolean
          flag_key: string
          id?: string
          updated_at?: string
        }
        Update: {
          brand_client_id?: string
          created_at?: string
          enabled?: boolean
          flag_key?: string
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_feature_flags_brand_client_id_fkey"
            columns: ["brand_client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_guides: {
        Row: {
          brand_client_id: string
          created_at: string
          created_by: string | null
          extracted_rules_json: Json | null
          id: string
          raw_text: string | null
          source_type: string
          status: string
          tone_profile_json: Json | null
          updated_at: string
          version: number
        }
        Insert: {
          brand_client_id: string
          created_at?: string
          created_by?: string | null
          extracted_rules_json?: Json | null
          id?: string
          raw_text?: string | null
          source_type?: string
          status?: string
          tone_profile_json?: Json | null
          updated_at?: string
          version?: number
        }
        Update: {
          brand_client_id?: string
          created_at?: string
          created_by?: string | null
          extracted_rules_json?: Json | null
          id?: string
          raw_text?: string | null
          source_type?: string
          status?: string
          tone_profile_json?: Json | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "brand_guides_brand_client_id_fkey"
            columns: ["brand_client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_plans: {
        Row: {
          campaign_revenue_share_percent: number | null
          code: string
          content_type: string | null
          created_at: string | null
          description: string | null
          display_order: number | null
          id: string
          included_internal_campaign_assets: number
          included_static_posts: number
          included_videos: number
          is_active: boolean | null
          monthly_price_brl: number
          monthly_stories: number | null
          name: string
          tier: string | null
          weekly_posts: number | null
          weekly_stories: number | null
          weekly_videos: number | null
        }
        Insert: {
          campaign_revenue_share_percent?: number | null
          code: string
          content_type?: string | null
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          included_internal_campaign_assets?: number
          included_static_posts?: number
          included_videos?: number
          is_active?: boolean | null
          monthly_price_brl?: number
          monthly_stories?: number | null
          name: string
          tier?: string | null
          weekly_posts?: number | null
          weekly_stories?: number | null
          weekly_videos?: number | null
        }
        Update: {
          campaign_revenue_share_percent?: number | null
          code?: string
          content_type?: string | null
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          included_internal_campaign_assets?: number
          included_static_posts?: number
          included_videos?: number
          is_active?: boolean | null
          monthly_price_brl?: number
          monthly_stories?: number | null
          name?: string
          tier?: string | null
          weekly_posts?: number | null
          weekly_stories?: number | null
          weekly_videos?: number | null
        }
        Relationships: []
      }
      brand_subscriptions: {
        Row: {
          agreed_monthly_price: number | null
          brand_client_id: string
          commercial_notes: string | null
          created_at: string | null
          cycle_end: string
          cycle_start: string
          days_remaining_cached: number | null
          extra_internal_assets: number | null
          grace_days: number | null
          id: string
          is_legacy: boolean | null
          last_payment_at: string | null
          mercadopago_checkout_url: string | null
          mercadopago_preapproval_id: string | null
          plan_id: string
          renew_day_of_month: number | null
          revenue_share_percent: number | null
          status:
            | Database["public"]["Enums"]["brand_subscription_status"]
            | null
          updated_at: string | null
        }
        Insert: {
          agreed_monthly_price?: number | null
          brand_client_id: string
          commercial_notes?: string | null
          created_at?: string | null
          cycle_end?: string
          cycle_start?: string
          days_remaining_cached?: number | null
          extra_internal_assets?: number | null
          grace_days?: number | null
          id?: string
          is_legacy?: boolean | null
          last_payment_at?: string | null
          mercadopago_checkout_url?: string | null
          mercadopago_preapproval_id?: string | null
          plan_id: string
          renew_day_of_month?: number | null
          revenue_share_percent?: number | null
          status?:
            | Database["public"]["Enums"]["brand_subscription_status"]
            | null
          updated_at?: string | null
        }
        Update: {
          agreed_monthly_price?: number | null
          brand_client_id?: string
          commercial_notes?: string | null
          created_at?: string | null
          cycle_end?: string
          cycle_start?: string
          days_remaining_cached?: number | null
          extra_internal_assets?: number | null
          grace_days?: number | null
          id?: string
          is_legacy?: boolean | null
          last_payment_at?: string | null
          mercadopago_checkout_url?: string | null
          mercadopago_preapproval_id?: string | null
          plan_id?: string
          renew_day_of_month?: number | null
          revenue_share_percent?: number | null
          status?:
            | Database["public"]["Enums"]["brand_subscription_status"]
            | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "brand_subscriptions_brand_client_id_fkey"
            columns: ["brand_client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brand_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "brand_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_users: {
        Row: {
          brand_id: string
          can_view_active: boolean
          can_view_ended: boolean
          id: string
          invited_at: string
          invited_by: string | null
          last_login_at: string | null
          user_id: string
        }
        Insert: {
          brand_id: string
          can_view_active?: boolean
          can_view_ended?: boolean
          id?: string
          invited_at?: string
          invited_by?: string | null
          last_login_at?: string | null
          user_id: string
        }
        Update: {
          brand_id?: string
          can_view_active?: boolean
          can_view_ended?: boolean
          id?: string
          invited_at?: string
          invited_by?: string | null
          last_login_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_users_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
        ]
      }
      brands: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          logo_url: string | null
          name: string
          updated_at: string
          website: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      campaign_asset_influencers: {
        Row: {
          action_instruction: string | null
          campaign_asset_id: string
          created_at: string | null
          display_order: number | null
          expression_instruction: string | null
          id: string
          influencer_id: string
        }
        Insert: {
          action_instruction?: string | null
          campaign_asset_id: string
          created_at?: string | null
          display_order?: number | null
          expression_instruction?: string | null
          id?: string
          influencer_id: string
        }
        Update: {
          action_instruction?: string | null
          campaign_asset_id?: string
          created_at?: string | null
          display_order?: number | null
          expression_instruction?: string | null
          id?: string
          influencer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_asset_influencers_campaign_asset_id_fkey"
            columns: ["campaign_asset_id"]
            isOneToOne: false
            referencedRelation: "campaign_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_asset_influencers_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "campaign_asset_influencers_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_assets: {
        Row: {
          approved_at: string | null
          aspect_ratio: string | null
          brand_client_id: string
          campaign_id: string
          caption_text: string | null
          content_item_id: string | null
          created_at: string | null
          format: string
          id: string
          image_url: string | null
          influencer_id: string
          retries_text: number
          retries_visual: number
          status: string
          updated_at: string | null
        }
        Insert: {
          approved_at?: string | null
          aspect_ratio?: string | null
          brand_client_id: string
          campaign_id: string
          caption_text?: string | null
          content_item_id?: string | null
          created_at?: string | null
          format: string
          id?: string
          image_url?: string | null
          influencer_id: string
          retries_text?: number
          retries_visual?: number
          status?: string
          updated_at?: string | null
        }
        Update: {
          approved_at?: string | null
          aspect_ratio?: string | null
          brand_client_id?: string
          campaign_id?: string
          caption_text?: string | null
          content_item_id?: string | null
          created_at?: string | null
          format?: string
          id?: string
          image_url?: string | null
          influencer_id?: string
          retries_text?: number
          retries_visual?: number
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_assets_brand_client_id_fkey"
            columns: ["brand_client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_assets_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_assets_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_assets_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "campaign_assets_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_influencers: {
        Row: {
          advertiser_approval_status: string | null
          advertiser_approved_at: string | null
          approved_at: string | null
          campaign_id: string
          content_generated_at: string | null
          cost_cents: number | null
          id: string
          influencer_id: string
          owner_approval_status: string | null
          owner_approved_at: string | null
          owner_rejected_at: string | null
          owner_revenue: number | null
          rejection_reason: string | null
          revenue_paid_at: string | null
          status: string
          token_cost: number | null
        }
        Insert: {
          advertiser_approval_status?: string | null
          advertiser_approved_at?: string | null
          approved_at?: string | null
          campaign_id: string
          content_generated_at?: string | null
          cost_cents?: number | null
          id?: string
          influencer_id: string
          owner_approval_status?: string | null
          owner_approved_at?: string | null
          owner_rejected_at?: string | null
          owner_revenue?: number | null
          rejection_reason?: string | null
          revenue_paid_at?: string | null
          status?: string
          token_cost?: number | null
        }
        Update: {
          advertiser_approval_status?: string | null
          advertiser_approved_at?: string | null
          approved_at?: string | null
          campaign_id?: string
          content_generated_at?: string | null
          cost_cents?: number | null
          id?: string
          influencer_id?: string
          owner_approval_status?: string | null
          owner_approved_at?: string | null
          owner_rejected_at?: string | null
          owner_revenue?: number | null
          rejection_reason?: string | null
          revenue_paid_at?: string | null
          status?: string
          token_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_influencers_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_influencers_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "campaign_influencers_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_metrics: {
        Row: {
          campaign_id: string
          comments: number | null
          content_generated: number | null
          content_published: number | null
          created_at: string
          engagement_rate: number | null
          id: string
          impressions: number | null
          influencer_id: string | null
          last_synced_at: string | null
          likes: number | null
          period_end: string | null
          period_start: string | null
          platform: string
          posts_published: number | null
          reach: number | null
          reels_published: number | null
          saves: number | null
          shares: number | null
          stories_published: number | null
          updated_at: string
        }
        Insert: {
          campaign_id: string
          comments?: number | null
          content_generated?: number | null
          content_published?: number | null
          created_at?: string
          engagement_rate?: number | null
          id?: string
          impressions?: number | null
          influencer_id?: string | null
          last_synced_at?: string | null
          likes?: number | null
          period_end?: string | null
          period_start?: string | null
          platform?: string
          posts_published?: number | null
          reach?: number | null
          reels_published?: number | null
          saves?: number | null
          shares?: number | null
          stories_published?: number | null
          updated_at?: string
        }
        Update: {
          campaign_id?: string
          comments?: number | null
          content_generated?: number | null
          content_published?: number | null
          created_at?: string
          engagement_rate?: number | null
          id?: string
          impressions?: number | null
          influencer_id?: string | null
          last_synced_at?: string | null
          likes?: number | null
          period_end?: string | null
          period_start?: string | null
          platform?: string
          posts_published?: number | null
          reach?: number | null
          reels_published?: number | null
          saves?: number | null
          shares?: number | null
          stories_published?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_metrics_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_metrics_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "campaign_metrics_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_wallet_transactions: {
        Row: {
          amount_cents: number
          balance_after_cents: number
          campaign_id: string
          created_at: string
          description: string
          id: string
          transaction_type: string
          user_id: string
        }
        Insert: {
          amount_cents: number
          balance_after_cents: number
          campaign_id: string
          created_at?: string
          description: string
          id?: string
          transaction_type: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          balance_after_cents?: number
          campaign_id?: string
          created_at?: string
          description?: string
          id?: string
          transaction_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_wallet_transactions_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          advertiser_approval_status: string | null
          advertiser_approved_at: string | null
          approved_at: string | null
          b2c_company_description: string | null
          b2c_company_images: Json | null
          b2c_content_validated: boolean | null
          b2c_external_links: Json | null
          b2c_generation_count: number
          b2c_internal_prompt: string | null
          b2c_user_id: string | null
          b2c_validation_error: string | null
          brand_description: string | null
          brand_differentials: string | null
          brand_id: string | null
          brand_keywords: string | null
          brand_logo_url: string | null
          brand_name: string | null
          brand_product_images: Json | null
          brand_segment: string | null
          brand_tone: string | null
          brand_type: string | null
          brand_website: string | null
          campaign_language_mode: string | null
          campaign_prompt: string | null
          campaign_type: string
          charged_cost_cents: number | null
          created_at: string
          cta: string | null
          do_not_say: string | null
          end_date: string | null
          generated_at: string | null
          id: string
          influencer_approval_status: string | null
          influencer_approved_at: string | null
          influencer_rejected_at: string | null
          influencer_rejection_reason: string | null
          key_messages: string | null
          language: string | null
          name: string
          objective: string | null
          owner_brand_client_id: string | null
          posts_per_influencer: number
          publish_days: string[] | null
          publish_frequency: string
          reels_per_influencer: number
          reserved_cost_cents: number | null
          start_date: string | null
          status: Database["public"]["Enums"]["campaign_status_type"]
          stories_enabled: boolean
          stories_per_influencer: number
          strategic_notes: string | null
          target_audience: string | null
          total_cost_cents: number | null
          use_influencer_in_art: boolean
          use_influencer_name_in_text: boolean
        }
        Insert: {
          advertiser_approval_status?: string | null
          advertiser_approved_at?: string | null
          approved_at?: string | null
          b2c_company_description?: string | null
          b2c_company_images?: Json | null
          b2c_content_validated?: boolean | null
          b2c_external_links?: Json | null
          b2c_generation_count?: number
          b2c_internal_prompt?: string | null
          b2c_user_id?: string | null
          b2c_validation_error?: string | null
          brand_description?: string | null
          brand_differentials?: string | null
          brand_id?: string | null
          brand_keywords?: string | null
          brand_logo_url?: string | null
          brand_name?: string | null
          brand_product_images?: Json | null
          brand_segment?: string | null
          brand_tone?: string | null
          brand_type?: string | null
          brand_website?: string | null
          campaign_language_mode?: string | null
          campaign_prompt?: string | null
          campaign_type?: string
          charged_cost_cents?: number | null
          created_at?: string
          cta?: string | null
          do_not_say?: string | null
          end_date?: string | null
          generated_at?: string | null
          id?: string
          influencer_approval_status?: string | null
          influencer_approved_at?: string | null
          influencer_rejected_at?: string | null
          influencer_rejection_reason?: string | null
          key_messages?: string | null
          language?: string | null
          name: string
          objective?: string | null
          owner_brand_client_id?: string | null
          posts_per_influencer?: number
          publish_days?: string[] | null
          publish_frequency?: string
          reels_per_influencer?: number
          reserved_cost_cents?: number | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["campaign_status_type"]
          stories_enabled?: boolean
          stories_per_influencer?: number
          strategic_notes?: string | null
          target_audience?: string | null
          total_cost_cents?: number | null
          use_influencer_in_art?: boolean
          use_influencer_name_in_text?: boolean
        }
        Update: {
          advertiser_approval_status?: string | null
          advertiser_approved_at?: string | null
          approved_at?: string | null
          b2c_company_description?: string | null
          b2c_company_images?: Json | null
          b2c_content_validated?: boolean | null
          b2c_external_links?: Json | null
          b2c_generation_count?: number
          b2c_internal_prompt?: string | null
          b2c_user_id?: string | null
          b2c_validation_error?: string | null
          brand_description?: string | null
          brand_differentials?: string | null
          brand_id?: string | null
          brand_keywords?: string | null
          brand_logo_url?: string | null
          brand_name?: string | null
          brand_product_images?: Json | null
          brand_segment?: string | null
          brand_tone?: string | null
          brand_type?: string | null
          brand_website?: string | null
          campaign_language_mode?: string | null
          campaign_prompt?: string | null
          campaign_type?: string
          charged_cost_cents?: number | null
          created_at?: string
          cta?: string | null
          do_not_say?: string | null
          end_date?: string | null
          generated_at?: string | null
          id?: string
          influencer_approval_status?: string | null
          influencer_approved_at?: string | null
          influencer_rejected_at?: string | null
          influencer_rejection_reason?: string | null
          key_messages?: string | null
          language?: string | null
          name?: string
          objective?: string | null
          owner_brand_client_id?: string | null
          posts_per_influencer?: number
          publish_days?: string[] | null
          publish_frequency?: string
          reels_per_influencer?: number
          reserved_cost_cents?: number | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["campaign_status_type"]
          stories_enabled?: boolean
          stories_per_influencer?: number
          strategic_notes?: string | null
          target_audience?: string | null
          total_cost_cents?: number | null
          use_influencer_in_art?: boolean
          use_influencer_name_in_text?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_owner_brand_client_id_fkey"
            columns: ["owner_brand_client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      character_episode_memory: {
        Row: {
          canon_notes: string | null
          character_profile_id: string
          conflict: string | null
          created_at: string | null
          episode_title: string | null
          id: string
          premise: string | null
          resolution: string | null
        }
        Insert: {
          canon_notes?: string | null
          character_profile_id: string
          conflict?: string | null
          created_at?: string | null
          episode_title?: string | null
          id?: string
          premise?: string | null
          resolution?: string | null
        }
        Update: {
          canon_notes?: string | null
          character_profile_id?: string
          conflict?: string | null
          created_at?: string | null
          episode_title?: string | null
          id?: string
          premise?: string | null
          resolution?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "character_episode_memory_character_profile_id_fkey"
            columns: ["character_profile_id"]
            isOneToOne: false
            referencedRelation: "character_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      character_generation_jobs: {
        Row: {
          character_profile_id: string
          created_at: string | null
          error: string | null
          id: string
          job_type: string
          output_json: Json | null
          prompt_input_json: Json | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          character_profile_id: string
          created_at?: string | null
          error?: string | null
          id?: string
          job_type: string
          output_json?: Json | null
          prompt_input_json?: Json | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          character_profile_id?: string
          created_at?: string | null
          error?: string | null
          id?: string
          job_type?: string
          output_json?: Json | null
          prompt_input_json?: Json | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "character_generation_jobs_character_profile_id_fkey"
            columns: ["character_profile_id"]
            isOneToOne: false
            referencedRelation: "character_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      character_profiles: {
        Row: {
          advanced_settings_json: Json | null
          audience: string | null
          backstory: string | null
          category: Database["public"]["Enums"]["character_category"]
          character_name: string
          content_modes_json: Json | null
          continuity_controls_json: Json | null
          continuity_preset: string | null
          created_at: string | null
          id: string
          identity_prompt: string | null
          influencer_id: string
          internal_name: string | null
          language: string | null
          personality_json: Json | null
          public_bio: string | null
          short_description: string | null
          status: Database["public"]["Enums"]["character_profile_status"] | null
          story_universe_json: Json | null
          style_lock_json: Json | null
          universe_name: string | null
          updated_at: string | null
          visual_identity_json: Json | null
        }
        Insert: {
          advanced_settings_json?: Json | null
          audience?: string | null
          backstory?: string | null
          category?: Database["public"]["Enums"]["character_category"]
          character_name: string
          content_modes_json?: Json | null
          continuity_controls_json?: Json | null
          continuity_preset?: string | null
          created_at?: string | null
          id?: string
          identity_prompt?: string | null
          influencer_id: string
          internal_name?: string | null
          language?: string | null
          personality_json?: Json | null
          public_bio?: string | null
          short_description?: string | null
          status?:
            | Database["public"]["Enums"]["character_profile_status"]
            | null
          story_universe_json?: Json | null
          style_lock_json?: Json | null
          universe_name?: string | null
          updated_at?: string | null
          visual_identity_json?: Json | null
        }
        Update: {
          advanced_settings_json?: Json | null
          audience?: string | null
          backstory?: string | null
          category?: Database["public"]["Enums"]["character_category"]
          character_name?: string
          content_modes_json?: Json | null
          continuity_controls_json?: Json | null
          continuity_preset?: string | null
          created_at?: string | null
          id?: string
          identity_prompt?: string | null
          influencer_id?: string
          internal_name?: string | null
          language?: string | null
          personality_json?: Json | null
          public_bio?: string | null
          short_description?: string | null
          status?:
            | Database["public"]["Enums"]["character_profile_status"]
            | null
          story_universe_json?: Json | null
          style_lock_json?: Json | null
          universe_name?: string | null
          updated_at?: string | null
          visual_identity_json?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "character_profiles_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "character_profiles_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      character_reference_assets: {
        Row: {
          asset_type: string
          character_profile_id: string
          created_at: string | null
          file_url: string
          id: string
          metadata_json: Json | null
          sort_order: number | null
        }
        Insert: {
          asset_type: string
          character_profile_id: string
          created_at?: string | null
          file_url: string
          id?: string
          metadata_json?: Json | null
          sort_order?: number | null
        }
        Update: {
          asset_type?: string
          character_profile_id?: string
          created_at?: string | null
          file_url?: string
          id?: string
          metadata_json?: Json | null
          sort_order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "character_reference_assets_character_profile_id_fkey"
            columns: ["character_profile_id"]
            isOneToOne: false
            referencedRelation: "character_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      character_scene_memory: {
        Row: {
          cast_json: Json | null
          character_profile_id: string
          continuity_notes: string | null
          created_at: string | null
          generated_assets_json: Json | null
          id: string
          location_json: Json | null
          scene_summary: string | null
          scene_type: string | null
          wardrobe_json: Json | null
        }
        Insert: {
          cast_json?: Json | null
          character_profile_id: string
          continuity_notes?: string | null
          created_at?: string | null
          generated_assets_json?: Json | null
          id?: string
          location_json?: Json | null
          scene_summary?: string | null
          scene_type?: string | null
          wardrobe_json?: Json | null
        }
        Update: {
          cast_json?: Json | null
          character_profile_id?: string
          continuity_notes?: string | null
          created_at?: string | null
          generated_assets_json?: Json | null
          id?: string
          location_json?: Json | null
          scene_summary?: string | null
          scene_type?: string | null
          wardrobe_json?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "character_scene_memory_character_profile_id_fkey"
            columns: ["character_profile_id"]
            isOneToOne: false
            referencedRelation: "character_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      client_briefs: {
        Row: {
          answers_json: Json | null
          brand_client_id: string
          created_at: string
          id: string
          questions_json: Json | null
          status: string
          submitted_at: string | null
        }
        Insert: {
          answers_json?: Json | null
          brand_client_id: string
          created_at?: string
          id?: string
          questions_json?: Json | null
          status?: string
          submitted_at?: string | null
        }
        Update: {
          answers_json?: Json | null
          brand_client_id?: string
          created_at?: string
          id?: string
          questions_json?: Json | null
          status?: string
          submitted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_briefs_brand_client_id_fkey"
            columns: ["brand_client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_contract_templates: {
        Row: {
          body_template_markdown: string
          code: string
          created_at: string
          id: string
          is_active: boolean
          title: string
        }
        Insert: {
          body_template_markdown?: string
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          title: string
        }
        Update: {
          body_template_markdown?: string
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          title?: string
        }
        Relationships: []
      }
      client_contracts: {
        Row: {
          brand_client_id: string
          contract_payload_json: Json | null
          created_at: string
          created_by_admin_user_id: string | null
          id: string
          rendered_body_markdown: string | null
          signature_hash: string | null
          signature_type: string | null
          signed_at: string | null
          signed_by_email: string | null
          signed_by_name: string | null
          status: string
          template_id: string | null
          updated_at: string
        }
        Insert: {
          brand_client_id: string
          contract_payload_json?: Json | null
          created_at?: string
          created_by_admin_user_id?: string | null
          id?: string
          rendered_body_markdown?: string | null
          signature_hash?: string | null
          signature_type?: string | null
          signed_at?: string | null
          signed_by_email?: string | null
          signed_by_name?: string | null
          status?: string
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          brand_client_id?: string
          contract_payload_json?: Json | null
          created_at?: string
          created_by_admin_user_id?: string | null
          id?: string
          rendered_body_markdown?: string | null
          signature_hash?: string | null
          signature_type?: string | null
          signed_at?: string | null
          signed_by_email?: string | null
          signed_by_name?: string | null
          status?: string
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_contracts_brand_client_id_fkey"
            columns: ["brand_client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_contracts_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "client_contract_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      client_quotes: {
        Row: {
          accepted_at: string | null
          brand_client_id: string
          brief_id: string | null
          created_at: string
          created_by_admin_user_id: string | null
          id: string
          line_items_json: Json | null
          notes: string | null
          sent_at: string | null
          status: string
          total_brl_cents: number
        }
        Insert: {
          accepted_at?: string | null
          brand_client_id: string
          brief_id?: string | null
          created_at?: string
          created_by_admin_user_id?: string | null
          id?: string
          line_items_json?: Json | null
          notes?: string | null
          sent_at?: string | null
          status?: string
          total_brl_cents?: number
        }
        Update: {
          accepted_at?: string | null
          brand_client_id?: string
          brief_id?: string | null
          created_at?: string
          created_by_admin_user_id?: string | null
          id?: string
          line_items_json?: Json | null
          notes?: string | null
          sent_at?: string | null
          status?: string
          total_brl_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "client_quotes_brand_client_id_fkey"
            columns: ["brand_client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_quotes_brief_id_fkey"
            columns: ["brief_id"]
            isOneToOne: false
            referencedRelation: "client_briefs"
            referencedColumns: ["id"]
          },
        ]
      }
      content_decision_rules: {
        Row: {
          avoid_days: string[] | null
          birthday_special_content: boolean | null
          created_at: string
          educational_percent: number | null
          entertainment_percent: number | null
          feed_objective: string | null
          feed_posts_per_week: number | null
          holiday_posting: boolean | null
          id: string
          influencer_id: string
          is_active: boolean | null
          notes: string | null
          peak_hours_end: string | null
          peak_hours_start: string | null
          personal_percent: number | null
          preferred_days: string[] | null
          promotional_percent: number | null
          reel_objective: string | null
          reels_per_week: number | null
          stories_per_day: number | null
          story_objective: string | null
          updated_at: string
          weekend_posting: boolean | null
        }
        Insert: {
          avoid_days?: string[] | null
          birthday_special_content?: boolean | null
          created_at?: string
          educational_percent?: number | null
          entertainment_percent?: number | null
          feed_objective?: string | null
          feed_posts_per_week?: number | null
          holiday_posting?: boolean | null
          id?: string
          influencer_id: string
          is_active?: boolean | null
          notes?: string | null
          peak_hours_end?: string | null
          peak_hours_start?: string | null
          personal_percent?: number | null
          preferred_days?: string[] | null
          promotional_percent?: number | null
          reel_objective?: string | null
          reels_per_week?: number | null
          stories_per_day?: number | null
          story_objective?: string | null
          updated_at?: string
          weekend_posting?: boolean | null
        }
        Update: {
          avoid_days?: string[] | null
          birthday_special_content?: boolean | null
          created_at?: string
          educational_percent?: number | null
          entertainment_percent?: number | null
          feed_objective?: string | null
          feed_posts_per_week?: number | null
          holiday_posting?: boolean | null
          id?: string
          influencer_id?: string
          is_active?: boolean | null
          notes?: string | null
          peak_hours_end?: string | null
          peak_hours_start?: string | null
          personal_percent?: number | null
          preferred_days?: string[] | null
          promotional_percent?: number | null
          reel_objective?: string | null
          reels_per_week?: number | null
          stories_per_day?: number | null
          story_objective?: string | null
          updated_at?: string
          weekend_posting?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "content_decision_rules_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "content_decision_rules_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      content_generation_audits: {
        Row: {
          content_id: string | null
          created_at: string
          error: string | null
          final_prompt: string | null
          generation_type: string
          id: string
          influencer_handle: string | null
          influencer_id: string
          influencer_name: string | null
          meta: Json | null
          model: string | null
          output_image_url: string | null
          output_text: string | null
          params: Json | null
          prompt_parts: Json | null
          provider: string | null
          seed: string | null
          selected_base_image: string | null
          source_images: Json | null
          step: string
        }
        Insert: {
          content_id?: string | null
          created_at?: string
          error?: string | null
          final_prompt?: string | null
          generation_type?: string
          id?: string
          influencer_handle?: string | null
          influencer_id: string
          influencer_name?: string | null
          meta?: Json | null
          model?: string | null
          output_image_url?: string | null
          output_text?: string | null
          params?: Json | null
          prompt_parts?: Json | null
          provider?: string | null
          seed?: string | null
          selected_base_image?: string | null
          source_images?: Json | null
          step: string
        }
        Update: {
          content_id?: string | null
          created_at?: string
          error?: string | null
          final_prompt?: string | null
          generation_type?: string
          id?: string
          influencer_handle?: string | null
          influencer_id?: string
          influencer_name?: string | null
          meta?: Json | null
          model?: string | null
          output_image_url?: string | null
          output_text?: string | null
          params?: Json | null
          prompt_parts?: Json | null
          provider?: string | null
          seed?: string | null
          selected_base_image?: string | null
          source_images?: Json | null
          step?: string
        }
        Relationships: []
      }
      content_item_metrics: {
        Row: {
          comments: number
          content_item_id: string
          content_type: string | null
          engagement_rate: number
          id: string
          impressions: number
          last_synced_at: string
          likes: number
          match_confidence: number | null
          match_method: string | null
          metrics_availability: string
          platform: string
          published_at: string | null
          reach: number
          saves: number
          shareboost_post_ref: string | null
          shareboost_profile_id: string | null
          shares: number
          source: string
        }
        Insert: {
          comments?: number
          content_item_id: string
          content_type?: string | null
          engagement_rate?: number
          id?: string
          impressions?: number
          last_synced_at?: string
          likes?: number
          match_confidence?: number | null
          match_method?: string | null
          metrics_availability?: string
          platform?: string
          published_at?: string | null
          reach?: number
          saves?: number
          shareboost_post_ref?: string | null
          shareboost_profile_id?: string | null
          shares?: number
          source?: string
        }
        Update: {
          comments?: number
          content_item_id?: string
          content_type?: string | null
          engagement_rate?: number
          id?: string
          impressions?: number
          last_synced_at?: string
          likes?: number
          match_confidence?: number | null
          match_method?: string | null
          metrics_availability?: string
          platform?: string
          published_at?: string | null
          reach?: number
          saves?: number
          shareboost_post_ref?: string | null
          shareboost_profile_id?: string | null
          shares?: number
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_item_metrics_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      content_items: {
        Row: {
          advertiser_approval_status: string | null
          advertiser_approved_at: string | null
          approval_status: string | null
          campaign_id: string | null
          caption_target_chars: number | null
          caption_v1: string | null
          caption_v2: string | null
          caption_v3: string | null
          content_source: string | null
          created_at: string
          cta: string | null
          day_key: string | null
          format: string | null
          format_type: string | null
          hashtags: string | null
          hook_a: string | null
          hook_b: string | null
          id: string
          identity_rules_version: number | null
          includes_creator_face: boolean | null
          influencer_id: string
          is_backlog: boolean
          is_watermarked: boolean | null
          language: string | null
          locale_notes: string | null
          media_prompt: string | null
          media_prompt_final: string | null
          needs_approval: boolean | null
          overlays: string | null
          parent_content_id: string | null
          platform_targets: string[] | null
          publish_pipeline_status: string | null
          published_at: string | null
          scheduled_at: string | null
          scheduled_window_end: string | null
          scheduled_window_start: string | null
          script_target_chars: number | null
          shot_list: string | null
          source_type: string | null
          status: Database["public"]["Enums"]["content_status_type"]
          story_rules_version: number | null
          target_client_id: string | null
          text_revision_count: number | null
          text_revision_notes: string | null
          timezone: string | null
          topic: string | null
          type: Database["public"]["Enums"]["content_type"]
          video_asset_url: string | null
          video_audio_duration_ms: number | null
          video_duration_seconds: number | null
          video_error: string | null
          video_mode: string | null
          video_music_style: string | null
          video_scenes: Json | null
          video_script_text: string | null
          video_status: string | null
          visual_asset_type: string | null
          visual_asset_url: string | null
          visual_error: string | null
          visual_locked: boolean | null
          visual_locked_at: string | null
          visual_prompt: string | null
          visual_provider: string | null
          visual_reference_url: string | null
          visual_rules_version: number | null
          visual_seed: number | null
          visual_status: string | null
          voice_audio_url: string | null
          voice_status: string | null
        }
        Insert: {
          advertiser_approval_status?: string | null
          advertiser_approved_at?: string | null
          approval_status?: string | null
          campaign_id?: string | null
          caption_target_chars?: number | null
          caption_v1?: string | null
          caption_v2?: string | null
          caption_v3?: string | null
          content_source?: string | null
          created_at?: string
          cta?: string | null
          day_key?: string | null
          format?: string | null
          format_type?: string | null
          hashtags?: string | null
          hook_a?: string | null
          hook_b?: string | null
          id?: string
          identity_rules_version?: number | null
          includes_creator_face?: boolean | null
          influencer_id: string
          is_backlog?: boolean
          is_watermarked?: boolean | null
          language?: string | null
          locale_notes?: string | null
          media_prompt?: string | null
          media_prompt_final?: string | null
          needs_approval?: boolean | null
          overlays?: string | null
          parent_content_id?: string | null
          platform_targets?: string[] | null
          publish_pipeline_status?: string | null
          published_at?: string | null
          scheduled_at?: string | null
          scheduled_window_end?: string | null
          scheduled_window_start?: string | null
          script_target_chars?: number | null
          shot_list?: string | null
          source_type?: string | null
          status?: Database["public"]["Enums"]["content_status_type"]
          story_rules_version?: number | null
          target_client_id?: string | null
          text_revision_count?: number | null
          text_revision_notes?: string | null
          timezone?: string | null
          topic?: string | null
          type: Database["public"]["Enums"]["content_type"]
          video_asset_url?: string | null
          video_audio_duration_ms?: number | null
          video_duration_seconds?: number | null
          video_error?: string | null
          video_mode?: string | null
          video_music_style?: string | null
          video_scenes?: Json | null
          video_script_text?: string | null
          video_status?: string | null
          visual_asset_type?: string | null
          visual_asset_url?: string | null
          visual_error?: string | null
          visual_locked?: boolean | null
          visual_locked_at?: string | null
          visual_prompt?: string | null
          visual_provider?: string | null
          visual_reference_url?: string | null
          visual_rules_version?: number | null
          visual_seed?: number | null
          visual_status?: string | null
          voice_audio_url?: string | null
          voice_status?: string | null
        }
        Update: {
          advertiser_approval_status?: string | null
          advertiser_approved_at?: string | null
          approval_status?: string | null
          campaign_id?: string | null
          caption_target_chars?: number | null
          caption_v1?: string | null
          caption_v2?: string | null
          caption_v3?: string | null
          content_source?: string | null
          created_at?: string
          cta?: string | null
          day_key?: string | null
          format?: string | null
          format_type?: string | null
          hashtags?: string | null
          hook_a?: string | null
          hook_b?: string | null
          id?: string
          identity_rules_version?: number | null
          includes_creator_face?: boolean | null
          influencer_id?: string
          is_backlog?: boolean
          is_watermarked?: boolean | null
          language?: string | null
          locale_notes?: string | null
          media_prompt?: string | null
          media_prompt_final?: string | null
          needs_approval?: boolean | null
          overlays?: string | null
          parent_content_id?: string | null
          platform_targets?: string[] | null
          publish_pipeline_status?: string | null
          published_at?: string | null
          scheduled_at?: string | null
          scheduled_window_end?: string | null
          scheduled_window_start?: string | null
          script_target_chars?: number | null
          shot_list?: string | null
          source_type?: string | null
          status?: Database["public"]["Enums"]["content_status_type"]
          story_rules_version?: number | null
          target_client_id?: string | null
          text_revision_count?: number | null
          text_revision_notes?: string | null
          timezone?: string | null
          topic?: string | null
          type?: Database["public"]["Enums"]["content_type"]
          video_asset_url?: string | null
          video_audio_duration_ms?: number | null
          video_duration_seconds?: number | null
          video_error?: string | null
          video_mode?: string | null
          video_music_style?: string | null
          video_scenes?: Json | null
          video_script_text?: string | null
          video_status?: string | null
          visual_asset_type?: string | null
          visual_asset_url?: string | null
          visual_error?: string | null
          visual_locked?: boolean | null
          visual_locked_at?: string | null
          visual_prompt?: string | null
          visual_provider?: string | null
          visual_reference_url?: string | null
          visual_rules_version?: number | null
          visual_seed?: number | null
          visual_status?: string | null
          voice_audio_url?: string | null
          voice_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_items_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_items_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "content_items_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_items_parent_content_id_fkey"
            columns: ["parent_content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_items_target_client_id_fkey"
            columns: ["target_client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      content_queue: {
        Row: {
          client_id: string | null
          content_item_id: string
          created_at: string
          error_message: string | null
          id: string
          influencer_id: string
          platform: string
          priority: number
          publish_job_id: string | null
          scheduled_for: string | null
          status: string
          updated_at: string
        }
        Insert: {
          client_id?: string | null
          content_item_id: string
          created_at?: string
          error_message?: string | null
          id?: string
          influencer_id: string
          platform?: string
          priority?: number
          publish_job_id?: string | null
          scheduled_for?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          content_item_id?: string
          created_at?: string
          error_message?: string | null
          id?: string
          influencer_id?: string
          platform?: string
          priority?: number
          publish_job_id?: string | null
          scheduled_for?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_queue_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_queue_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_queue_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "content_queue_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_queue_publish_job_id_fkey"
            columns: ["publish_job_id"]
            isOneToOne: false
            referencedRelation: "publish_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      content_usage_events: {
        Row: {
          client_id: string | null
          content_id: string
          content_type: string
          created_at: string
          cycle_key: string
          event_type: string
          id: string
          influencer_id: string
          source: string
          subscription_id: string | null
        }
        Insert: {
          client_id?: string | null
          content_id: string
          content_type: string
          created_at?: string
          cycle_key: string
          event_type?: string
          id?: string
          influencer_id: string
          source?: string
          subscription_id?: string | null
        }
        Update: {
          client_id?: string | null
          content_id?: string
          content_type?: string
          created_at?: string
          cycle_key?: string
          event_type?: string
          id?: string
          influencer_id?: string
          source?: string
          subscription_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_usage_events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_usage_events_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_usage_events_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "content_usage_events_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_usage_events_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "influencer_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      creative_asset_links: {
        Row: {
          brand_client_id: string | null
          created_at: string
          creative_asset_id: string
          id: string
          ref_id: string
          ref_type: string
        }
        Insert: {
          brand_client_id?: string | null
          created_at?: string
          creative_asset_id: string
          id?: string
          ref_id: string
          ref_type: string
        }
        Update: {
          brand_client_id?: string | null
          created_at?: string
          creative_asset_id?: string
          id?: string
          ref_id?: string
          ref_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "creative_asset_links_brand_client_id_fkey"
            columns: ["brand_client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creative_asset_links_creative_asset_id_fkey"
            columns: ["creative_asset_id"]
            isOneToOne: false
            referencedRelation: "creative_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      creative_assets: {
        Row: {
          approved_at: string | null
          asset_type: string
          brand_client_id: string | null
          channel_format: string
          created_at: string
          file_url: string | null
          id: string
          influencer_id: string | null
          metadata_json: Json | null
          owner_user_id: string | null
          scope: string
          semantic_summary: string | null
          source: string
          status: string
          tags: string[] | null
          thumb_url: string | null
          title: string | null
        }
        Insert: {
          approved_at?: string | null
          asset_type?: string
          brand_client_id?: string | null
          channel_format?: string
          created_at?: string
          file_url?: string | null
          id?: string
          influencer_id?: string | null
          metadata_json?: Json | null
          owner_user_id?: string | null
          scope?: string
          semantic_summary?: string | null
          source?: string
          status?: string
          tags?: string[] | null
          thumb_url?: string | null
          title?: string | null
        }
        Update: {
          approved_at?: string | null
          asset_type?: string
          brand_client_id?: string | null
          channel_format?: string
          created_at?: string
          file_url?: string | null
          id?: string
          influencer_id?: string | null
          metadata_json?: Json | null
          owner_user_id?: string | null
          scope?: string
          semantic_summary?: string | null
          source?: string
          status?: string
          tags?: string[] | null
          thumb_url?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "creative_assets_brand_client_id_fkey"
            columns: ["brand_client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creative_assets_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "creative_assets_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_activities: {
        Row: {
          created_at: string
          id: string
          lead_id: string
          metadata: Json | null
          summary: string
          type: Database["public"]["Enums"]["crm_activity_type"]
        }
        Insert: {
          created_at?: string
          id?: string
          lead_id: string
          metadata?: Json | null
          summary: string
          type?: Database["public"]["Enums"]["crm_activity_type"]
        }
        Update: {
          created_at?: string
          id?: string
          lead_id?: string
          metadata?: Json | null
          summary?: string
          type?: Database["public"]["Enums"]["crm_activity_type"]
        }
        Relationships: [
          {
            foreignKeyName: "crm_activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_leads: {
        Row: {
          assigned_to: string | null
          company_name: string | null
          created_at: string
          email: string | null
          estimated_value_brl: number | null
          full_name: string
          id: string
          instagram_handle: string | null
          interested_in: Database["public"]["Enums"]["crm_lead_interest"] | null
          last_contact_at: string | null
          next_followup_at: string | null
          notes: string | null
          origin: Database["public"]["Enums"]["crm_lead_origin"]
          phone_whatsapp: string | null
          related_brand_client_id: string | null
          stage: Database["public"]["Enums"]["crm_lead_stage"]
          stage_reason: string | null
          tags: string[] | null
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          company_name?: string | null
          created_at?: string
          email?: string | null
          estimated_value_brl?: number | null
          full_name: string
          id?: string
          instagram_handle?: string | null
          interested_in?:
            | Database["public"]["Enums"]["crm_lead_interest"]
            | null
          last_contact_at?: string | null
          next_followup_at?: string | null
          notes?: string | null
          origin?: Database["public"]["Enums"]["crm_lead_origin"]
          phone_whatsapp?: string | null
          related_brand_client_id?: string | null
          stage?: Database["public"]["Enums"]["crm_lead_stage"]
          stage_reason?: string | null
          tags?: string[] | null
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          company_name?: string | null
          created_at?: string
          email?: string | null
          estimated_value_brl?: number | null
          full_name?: string
          id?: string
          instagram_handle?: string | null
          interested_in?:
            | Database["public"]["Enums"]["crm_lead_interest"]
            | null
          last_contact_at?: string | null
          next_followup_at?: string | null
          notes?: string | null
          origin?: Database["public"]["Enums"]["crm_lead_origin"]
          phone_whatsapp?: string | null
          related_brand_client_id?: string | null
          stage?: Database["public"]["Enums"]["crm_lead_stage"]
          stage_reason?: string | null
          tags?: string[] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_leads_related_brand_client_id_fkey"
            columns: ["related_brand_client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_quote_influencers: {
        Row: {
          followers_simulated: number | null
          id: string
          influencer_id: string | null
          influencer_name: string
          niche: string | null
          notes: string | null
          quote_id: string
        }
        Insert: {
          followers_simulated?: number | null
          id?: string
          influencer_id?: string | null
          influencer_name: string
          niche?: string | null
          notes?: string | null
          quote_id: string
        }
        Update: {
          followers_simulated?: number | null
          id?: string
          influencer_id?: string | null
          influencer_name?: string
          niche?: string | null
          notes?: string | null
          quote_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_quote_influencers_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "crm_quote_influencers_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_quote_influencers_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "crm_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_quotes: {
        Row: {
          ai_quote_image_prompt: string | null
          ai_quote_image_url: string | null
          commercial_notes: string | null
          created_at: string
          id: string
          included_deliverables: Json | null
          lead_id: string
          monthly_price_brl: number
          override_price_brl: number | null
          plan_tier: string | null
          plan_type: string | null
          revenue_share_enabled: boolean
          revenue_share_percent: number | null
          setup_fee_brl: number | null
          status: Database["public"]["Enums"]["crm_quote_status"]
          title: string
          updated_at: string
          validity_days: number
          version: number
        }
        Insert: {
          ai_quote_image_prompt?: string | null
          ai_quote_image_url?: string | null
          commercial_notes?: string | null
          created_at?: string
          id?: string
          included_deliverables?: Json | null
          lead_id: string
          monthly_price_brl?: number
          override_price_brl?: number | null
          plan_tier?: string | null
          plan_type?: string | null
          revenue_share_enabled?: boolean
          revenue_share_percent?: number | null
          setup_fee_brl?: number | null
          status?: Database["public"]["Enums"]["crm_quote_status"]
          title: string
          updated_at?: string
          validity_days?: number
          version?: number
        }
        Update: {
          ai_quote_image_prompt?: string | null
          ai_quote_image_url?: string | null
          commercial_notes?: string | null
          created_at?: string
          id?: string
          included_deliverables?: Json | null
          lead_id?: string
          monthly_price_brl?: number
          override_price_brl?: number | null
          plan_tier?: string | null
          plan_type?: string | null
          revenue_share_enabled?: boolean
          revenue_share_percent?: number | null
          setup_fee_brl?: number | null
          status?: Database["public"]["Enums"]["crm_quote_status"]
          title?: string
          updated_at?: string
          validity_days?: number
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "crm_quotes_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      diagnostics_runs: {
        Row: {
          created_at: string
          id: string
          results_json: Json | null
          run_at: string
          summary_status: string
        }
        Insert: {
          created_at?: string
          id?: string
          results_json?: Json | null
          run_at?: string
          summary_status?: string
        }
        Update: {
          created_at?: string
          id?: string
          results_json?: Json | null
          run_at?: string
          summary_status?: string
        }
        Relationships: []
      }
      follower_memory: {
        Row: {
          display_name: string | null
          engagement_score: number | null
          external_user_id: string
          external_username: string | null
          first_seen_at: string
          follower_count: number | null
          following_count: number | null
          id: string
          influencer_id: string
          is_brand: boolean | null
          is_business: boolean | null
          is_potential_collaborator: boolean | null
          is_spam: boolean | null
          is_verified: boolean | null
          last_interaction_at: string | null
          notes: string | null
          profile_url: string | null
          relationship_status: string | null
          tags: string[] | null
          total_interactions: number | null
          updated_at: string
        }
        Insert: {
          display_name?: string | null
          engagement_score?: number | null
          external_user_id: string
          external_username?: string | null
          first_seen_at?: string
          follower_count?: number | null
          following_count?: number | null
          id?: string
          influencer_id: string
          is_brand?: boolean | null
          is_business?: boolean | null
          is_potential_collaborator?: boolean | null
          is_spam?: boolean | null
          is_verified?: boolean | null
          last_interaction_at?: string | null
          notes?: string | null
          profile_url?: string | null
          relationship_status?: string | null
          tags?: string[] | null
          total_interactions?: number | null
          updated_at?: string
        }
        Update: {
          display_name?: string | null
          engagement_score?: number | null
          external_user_id?: string
          external_username?: string | null
          first_seen_at?: string
          follower_count?: number | null
          following_count?: number | null
          id?: string
          influencer_id?: string
          is_brand?: boolean | null
          is_business?: boolean | null
          is_potential_collaborator?: boolean | null
          is_spam?: boolean | null
          is_verified?: boolean | null
          last_interaction_at?: string | null
          notes?: string | null
          profile_url?: string | null
          relationship_status?: string | null
          tags?: string[] | null
          total_interactions?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "follower_memory_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "follower_memory_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      heygen_assets: {
        Row: {
          asset_type: string
          created_at: string
          heygen_talking_photo_id: string | null
          id: string
          influencer_id: string
          source_audio_url: string | null
          source_image_url: string
        }
        Insert: {
          asset_type?: string
          created_at?: string
          heygen_talking_photo_id?: string | null
          id?: string
          influencer_id: string
          source_audio_url?: string | null
          source_image_url: string
        }
        Update: {
          asset_type?: string
          created_at?: string
          heygen_talking_photo_id?: string | null
          id?: string
          influencer_id?: string
          source_audio_url?: string | null
          source_image_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "heygen_assets_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "heygen_assets_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      heygen_jobs: {
        Row: {
          campaign_id: string | null
          content_item_id: string | null
          created_at: string
          error_message: string | null
          fallback_count: number
          heygen_job_id: string | null
          heygen_video_id: string | null
          id: string
          influencer_id: string
          look_id: string | null
          mode: string
          motion_id: string | null
          operation_id: string | null
          output_video_url: string | null
          request_payload: Json | null
          response_payload: Json | null
          risk_score: number
          status: string
          talking_photo_id: string | null
          updated_at: string
          video_engine: string | null
        }
        Insert: {
          campaign_id?: string | null
          content_item_id?: string | null
          created_at?: string
          error_message?: string | null
          fallback_count?: number
          heygen_job_id?: string | null
          heygen_video_id?: string | null
          id?: string
          influencer_id: string
          look_id?: string | null
          mode?: string
          motion_id?: string | null
          operation_id?: string | null
          output_video_url?: string | null
          request_payload?: Json | null
          response_payload?: Json | null
          risk_score?: number
          status?: string
          talking_photo_id?: string | null
          updated_at?: string
          video_engine?: string | null
        }
        Update: {
          campaign_id?: string | null
          content_item_id?: string | null
          created_at?: string
          error_message?: string | null
          fallback_count?: number
          heygen_job_id?: string | null
          heygen_video_id?: string | null
          id?: string
          influencer_id?: string
          look_id?: string | null
          mode?: string
          motion_id?: string | null
          operation_id?: string | null
          output_video_url?: string | null
          request_payload?: Json | null
          response_payload?: Json | null
          risk_score?: number
          status?: string
          talking_photo_id?: string | null
          updated_at?: string
          video_engine?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "heygen_jobs_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "heygen_jobs_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "heygen_jobs_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "heygen_jobs_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      heygen_profiles: {
        Row: {
          created_at: string
          heygen_avatar_group_id: string | null
          id: string
          influencer_id: string
          last_trained_at: string | null
          notes: string | null
          training_status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          heygen_avatar_group_id?: string | null
          id?: string
          influencer_id: string
          last_trained_at?: string | null
          notes?: string | null
          training_status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          heygen_avatar_group_id?: string | null
          id?: string
          influencer_id?: string
          last_trained_at?: string | null
          notes?: string | null
          training_status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "heygen_profiles_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "heygen_profiles_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      heygen_prompts_global: {
        Row: {
          id: string
          key: string
          updated_at: string
          value: string
        }
        Insert: {
          id?: string
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          id?: string
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      identity_similarity_audit: {
        Row: {
          analysis_text: string | null
          anchor_face_url: string
          candidate_image_url: string
          content_id: string | null
          created_at: string
          decision: string
          embedding_model_name: string | null
          embedding_model_version: string | null
          face_bbox_anchor: Json | null
          face_bbox_candidate: Json | null
          face_detected_anchor: boolean | null
          face_detected_candidate: boolean | null
          feature_scores: Json | null
          id: string
          image_hash_anchor: string | null
          image_hash_candidate: string | null
          influencer_id: string
          job_id: string | null
          number_of_faces_detected_candidate: number | null
          preprocess_steps: Json | null
          rejection_reason: string | null
          similarity_final: number
          similarity_raw: number | null
          source_function: string | null
          threshold_used: number
        }
        Insert: {
          analysis_text?: string | null
          anchor_face_url: string
          candidate_image_url: string
          content_id?: string | null
          created_at?: string
          decision: string
          embedding_model_name?: string | null
          embedding_model_version?: string | null
          face_bbox_anchor?: Json | null
          face_bbox_candidate?: Json | null
          face_detected_anchor?: boolean | null
          face_detected_candidate?: boolean | null
          feature_scores?: Json | null
          id?: string
          image_hash_anchor?: string | null
          image_hash_candidate?: string | null
          influencer_id: string
          job_id?: string | null
          number_of_faces_detected_candidate?: number | null
          preprocess_steps?: Json | null
          rejection_reason?: string | null
          similarity_final: number
          similarity_raw?: number | null
          source_function?: string | null
          threshold_used?: number
        }
        Update: {
          analysis_text?: string | null
          anchor_face_url?: string
          candidate_image_url?: string
          content_id?: string | null
          created_at?: string
          decision?: string
          embedding_model_name?: string | null
          embedding_model_version?: string | null
          face_bbox_anchor?: Json | null
          face_bbox_candidate?: Json | null
          face_detected_anchor?: boolean | null
          face_detected_candidate?: boolean | null
          feature_scores?: Json | null
          id?: string
          image_hash_anchor?: string | null
          image_hash_candidate?: string | null
          influencer_id?: string
          job_id?: string | null
          number_of_faces_detected_candidate?: number | null
          preprocess_steps?: Json | null
          rejection_reason?: string | null
          similarity_final?: number
          similarity_raw?: number | null
          source_function?: string | null
          threshold_used?: number
        }
        Relationships: [
          {
            foreignKeyName: "identity_similarity_audit_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "identity_similarity_audit_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_agent_memory: {
        Row: {
          contexto_narrativo: string | null
          id: string
          influencer_id: string
          memoria_eventos: Json | null
          ultima_marca_usada: string | null
          ultima_viagem: string | null
          ultimo_evento: string | null
          ultimo_post: Json | null
          ultimo_restaurante: string | null
          updated_at: string
        }
        Insert: {
          contexto_narrativo?: string | null
          id?: string
          influencer_id: string
          memoria_eventos?: Json | null
          ultima_marca_usada?: string | null
          ultima_viagem?: string | null
          ultimo_evento?: string | null
          ultimo_post?: Json | null
          ultimo_restaurante?: string | null
          updated_at?: string
        }
        Update: {
          contexto_narrativo?: string | null
          id?: string
          influencer_id?: string
          memoria_eventos?: Json | null
          ultima_marca_usada?: string | null
          ultima_viagem?: string | null
          ultimo_evento?: string | null
          ultimo_post?: Json | null
          ultimo_restaurante?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_agent_memory_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_agent_memory_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_agents: {
        Row: {
          active_brand_guide_id: string | null
          autonomy_level: number
          brand_client_id: string | null
          created_at: string
          id: string
          influencer_id: string
          last_active_at: string | null
          mode: string
          personality_snapshot: Json | null
          status: string
          updated_at: string
        }
        Insert: {
          active_brand_guide_id?: string | null
          autonomy_level?: number
          brand_client_id?: string | null
          created_at?: string
          id?: string
          influencer_id: string
          last_active_at?: string | null
          mode?: string
          personality_snapshot?: Json | null
          status?: string
          updated_at?: string
        }
        Update: {
          active_brand_guide_id?: string | null
          autonomy_level?: number
          brand_client_id?: string | null
          created_at?: string
          id?: string
          influencer_id?: string
          last_active_at?: string | null
          mode?: string
          personality_snapshot?: Json | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_agents_active_brand_guide_id_fkey"
            columns: ["active_brand_guide_id"]
            isOneToOne: false
            referencedRelation: "brand_guides"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_agents_brand_client_id_fkey"
            columns: ["brand_client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_agents_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_agents_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_assets: {
        Row: {
          asset_url: string | null
          campanha_ativa: boolean
          categoria: string
          contexto_de_uso: string | null
          created_at: string
          descricao: string | null
          id: string
          influencer_id: string
          marca: string | null
          metadata: Json | null
          nome: string
          prioridade: number
          tipo_de_conteudo: string | null
          updated_at: string
        }
        Insert: {
          asset_url?: string | null
          campanha_ativa?: boolean
          categoria?: string
          contexto_de_uso?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          influencer_id: string
          marca?: string | null
          metadata?: Json | null
          nome: string
          prioridade?: number
          tipo_de_conteudo?: string | null
          updated_at?: string
        }
        Update: {
          asset_url?: string | null
          campanha_ativa?: boolean
          categoria?: string
          contexto_de_uso?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          influencer_id?: string
          marca?: string | null
          metadata?: Json | null
          nome?: string
          prioridade?: number
          tipo_de_conteudo?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_assets_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_assets_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_channels: {
        Row: {
          channel: string
          created_at: string
          decision_log_id: string | null
          direction: string
          id: string
          influencer_id: string
          message_text: string
          responded_at: string | null
          response_text: string | null
          sender_name: string | null
          simulated: boolean
        }
        Insert: {
          channel: string
          created_at?: string
          decision_log_id?: string | null
          direction?: string
          id?: string
          influencer_id: string
          message_text: string
          responded_at?: string | null
          response_text?: string | null
          sender_name?: string | null
          simulated?: boolean
        }
        Update: {
          channel?: string
          created_at?: string
          decision_log_id?: string | null
          direction?: string
          id?: string
          influencer_id?: string
          message_text?: string
          responded_at?: string | null
          response_text?: string | null
          sender_name?: string | null
          simulated?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "fk_channels_decision_log"
            columns: ["decision_log_id"]
            isOneToOne: false
            referencedRelation: "influencer_decision_logs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_channels_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_channels_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_clients: {
        Row: {
          client_id: string
          created_at: string
          id: string
          influencer_id: string
          role: string
        }
        Insert: {
          client_id: string
          created_at?: string
          id?: string
          influencer_id: string
          role?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          influencer_id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_clients_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_clients_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_clients_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_content_schedule: {
        Row: {
          content_type: string
          created_at: string
          delivered_content_item_id: string | null
          id: string
          influencer_id: string
          scheduled_for: string
          skip_reason: string | null
          status: string
          subscription_id: string | null
          updated_at: string
        }
        Insert: {
          content_type: string
          created_at?: string
          delivered_content_item_id?: string | null
          id?: string
          influencer_id: string
          scheduled_for: string
          skip_reason?: string | null
          status?: string
          subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          content_type?: string
          created_at?: string
          delivered_content_item_id?: string | null
          id?: string
          influencer_id?: string
          scheduled_for?: string
          skip_reason?: string | null
          status?: string
          subscription_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_content_schedule_delivered_content_item_id_fkey"
            columns: ["delivered_content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_content_schedule_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_content_schedule_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_content_schedule_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "influencer_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_creative_memory: {
        Row: {
          body_direction: string
          content_item_id: string
          created_at: string
          dominant_emotion: string
          framing_type: string
          id: string
          influencer_id: string
          text_structure: string
        }
        Insert: {
          body_direction: string
          content_item_id: string
          created_at?: string
          dominant_emotion: string
          framing_type: string
          id?: string
          influencer_id: string
          text_structure: string
        }
        Update: {
          body_direction?: string
          content_item_id?: string
          created_at?: string
          dominant_emotion?: string
          framing_type?: string
          id?: string
          influencer_id?: string
          text_structure?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_creative_memory_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: true
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_creative_memory_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_creative_memory_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_credentials: {
        Row: {
          birth_date: string | null
          birth_date_source: string | null
          birthday_post_last_year: number | null
          birthday_timezone: string | null
          created_at: string
          gmail_email: string | null
          gmail_password_encrypted: string | null
          id: string
          influencer_id: string
          instagram_password_encrypted: string | null
          instagram_username: string | null
          notes: string | null
          updated_at: string
        }
        Insert: {
          birth_date?: string | null
          birth_date_source?: string | null
          birthday_post_last_year?: number | null
          birthday_timezone?: string | null
          created_at?: string
          gmail_email?: string | null
          gmail_password_encrypted?: string | null
          id?: string
          influencer_id: string
          instagram_password_encrypted?: string | null
          instagram_username?: string | null
          notes?: string | null
          updated_at?: string
        }
        Update: {
          birth_date?: string | null
          birth_date_source?: string | null
          birthday_post_last_year?: number | null
          birthday_timezone?: string | null
          created_at?: string
          gmail_email?: string | null
          gmail_password_encrypted?: string | null
          id?: string
          influencer_id?: string
          instagram_password_encrypted?: string | null
          instagram_username?: string | null
          notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_credentials_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_credentials_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_credits_ledger: {
        Row: {
          created_at: string
          credit_type: Database["public"]["Enums"]["influencer_credit_type"]
          cycle_key: string
          delta: number
          id: string
          influencer_id: string
          origin: string
          reason: string
          ref_id: string | null
          ref_table: string | null
          subscription_id: string | null
        }
        Insert: {
          created_at?: string
          credit_type: Database["public"]["Enums"]["influencer_credit_type"]
          cycle_key: string
          delta: number
          id?: string
          influencer_id: string
          origin?: string
          reason: string
          ref_id?: string | null
          ref_table?: string | null
          subscription_id?: string | null
        }
        Update: {
          created_at?: string
          credit_type?: Database["public"]["Enums"]["influencer_credit_type"]
          cycle_key?: string
          delta?: number
          id?: string
          influencer_id?: string
          origin?: string
          reason?: string
          ref_id?: string | null
          ref_table?: string | null
          subscription_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "influencer_credits_ledger_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_credits_ledger_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_credits_ledger_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "influencer_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_daily_tasks: {
        Row: {
          brand_client_id: string | null
          channel: string | null
          created_at: string
          description: string | null
          id: string
          influencer_id: string
          metadata_json: Json | null
          mode: string
          status: string
          task_date: string
          task_type: string
          title: string
          updated_at: string
        }
        Insert: {
          brand_client_id?: string | null
          channel?: string | null
          created_at?: string
          description?: string | null
          id?: string
          influencer_id: string
          metadata_json?: Json | null
          mode?: string
          status?: string
          task_date?: string
          task_type?: string
          title: string
          updated_at?: string
        }
        Update: {
          brand_client_id?: string | null
          channel?: string | null
          created_at?: string
          description?: string | null
          id?: string
          influencer_id?: string
          metadata_json?: Json | null
          mode?: string
          status?: string
          task_date?: string
          task_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_daily_tasks_brand_client_id_fkey"
            columns: ["brand_client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_daily_tasks_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_daily_tasks_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_decision_logs: {
        Row: {
          context_summary: string | null
          created_at: string
          decision: string
          decision_type: string
          executed: boolean
          id: string
          influencer_id: string
          justification: string | null
          metadata_json: Json | null
          simulated: boolean
          suggested_action: string | null
          trigger_source: string | null
        }
        Insert: {
          context_summary?: string | null
          created_at?: string
          decision: string
          decision_type: string
          executed?: boolean
          id?: string
          influencer_id: string
          justification?: string | null
          metadata_json?: Json | null
          simulated?: boolean
          suggested_action?: string | null
          trigger_source?: string | null
        }
        Update: {
          context_summary?: string | null
          created_at?: string
          decision?: string
          decision_type?: string
          executed?: boolean
          id?: string
          influencer_id?: string
          justification?: string | null
          metadata_json?: Json | null
          simulated?: boolean
          suggested_action?: string | null
          trigger_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "influencer_decision_logs_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_decision_logs_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_life_modes: {
        Row: {
          active_brand_guide_id: string | null
          allowed_channels: string[] | null
          autonomy_level: number
          brand_client_id: string | null
          created_at: string
          id: string
          influencer_id: string
          mode: string
          quiet_hours_json: Json | null
          updated_at: string
        }
        Insert: {
          active_brand_guide_id?: string | null
          allowed_channels?: string[] | null
          autonomy_level?: number
          brand_client_id?: string | null
          created_at?: string
          id?: string
          influencer_id: string
          mode?: string
          quiet_hours_json?: Json | null
          updated_at?: string
        }
        Update: {
          active_brand_guide_id?: string | null
          allowed_channels?: string[] | null
          autonomy_level?: number
          brand_client_id?: string | null
          created_at?: string
          id?: string
          influencer_id?: string
          mode?: string
          quiet_hours_json?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_life_modes_active_brand_guide_id_fkey"
            columns: ["active_brand_guide_id"]
            isOneToOne: false
            referencedRelation: "brand_guides"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_life_modes_brand_client_id_fkey"
            columns: ["brand_client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_life_modes_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_life_modes_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_memory_long: {
        Row: {
          category: string
          created_at: string
          evidence_refs: Json | null
          id: string
          importance: number | null
          influencer_id: string
          summary: string
          updated_at: string
        }
        Insert: {
          category?: string
          created_at?: string
          evidence_refs?: Json | null
          id?: string
          importance?: number | null
          influencer_id: string
          summary: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          evidence_refs?: Json | null
          id?: string
          importance?: number | null
          influencer_id?: string
          summary?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_memory_long_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_memory_long_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_memory_short: {
        Row: {
          content: string
          created_at: string
          expires_at: string
          id: string
          influencer_id: string
          memory_type: string
          relevance_score: number | null
          source: string | null
        }
        Insert: {
          content: string
          created_at?: string
          expires_at?: string
          id?: string
          influencer_id: string
          memory_type?: string
          relevance_score?: number | null
          source?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          expires_at?: string
          id?: string
          influencer_id?: string
          memory_type?: string
          relevance_score?: number | null
          source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "influencer_memory_short_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_memory_short_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_metrics_sim: {
        Row: {
          comments_7d: number
          engagement_rate: number
          followers_count: number
          followers_source: string | null
          following_count: number
          id: string
          impressions_7d: number
          influencer_id: string
          last_sync_source: string | null
          last_synced_at: string | null
          likes_7d: number
          posts_count: number
          profile_visits_7d: number
          raw_followers_value: number | null
          reach_7d: number
          saves_7d: number
          shares_7d: number
          tier: string
          updated_at: string
        }
        Insert: {
          comments_7d?: number
          engagement_rate?: number
          followers_count?: number
          followers_source?: string | null
          following_count?: number
          id?: string
          impressions_7d?: number
          influencer_id: string
          last_sync_source?: string | null
          last_synced_at?: string | null
          likes_7d?: number
          posts_count?: number
          profile_visits_7d?: number
          raw_followers_value?: number | null
          reach_7d?: number
          saves_7d?: number
          shares_7d?: number
          tier?: string
          updated_at?: string
        }
        Update: {
          comments_7d?: number
          engagement_rate?: number
          followers_count?: number
          followers_source?: string | null
          following_count?: number
          id?: string
          impressions_7d?: number
          influencer_id?: string
          last_sync_source?: string | null
          last_synced_at?: string | null
          likes_7d?: number
          posts_count?: number
          profile_visits_7d?: number
          raw_followers_value?: number | null
          reach_7d?: number
          saves_7d?: number
          shares_7d?: number
          tier?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_metrics_sim_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_metrics_sim_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_persona_expanded: {
        Row: {
          categorias_sensiveis: Json | null
          collab_permitida: boolean | null
          concorrentes_diretos: Json | null
          contexto_profissional: Json | null
          created_at: string
          estilo_de_vida: Json | null
          id: string
          identidade: Json | null
          influencer_id: string
          interview_answers: Json | null
          interview_status: string
          lugares_frequentes: Json | null
          marcas_e_parcerias: Json | null
          marcas_proibidas: Json | null
          marcas_representadas: Json | null
          raw_interview_text: string | null
          regras_de_decisao: Json | null
          relacoes: Json | null
          rotina_semanal: Json | null
          topicos_de_conteudo: Json | null
          updated_at: string
          whitelist_collabs: Json | null
        }
        Insert: {
          categorias_sensiveis?: Json | null
          collab_permitida?: boolean | null
          concorrentes_diretos?: Json | null
          contexto_profissional?: Json | null
          created_at?: string
          estilo_de_vida?: Json | null
          id?: string
          identidade?: Json | null
          influencer_id: string
          interview_answers?: Json | null
          interview_status?: string
          lugares_frequentes?: Json | null
          marcas_e_parcerias?: Json | null
          marcas_proibidas?: Json | null
          marcas_representadas?: Json | null
          raw_interview_text?: string | null
          regras_de_decisao?: Json | null
          relacoes?: Json | null
          rotina_semanal?: Json | null
          topicos_de_conteudo?: Json | null
          updated_at?: string
          whitelist_collabs?: Json | null
        }
        Update: {
          categorias_sensiveis?: Json | null
          collab_permitida?: boolean | null
          concorrentes_diretos?: Json | null
          contexto_profissional?: Json | null
          created_at?: string
          estilo_de_vida?: Json | null
          id?: string
          identidade?: Json | null
          influencer_id?: string
          interview_answers?: Json | null
          interview_status?: string
          lugares_frequentes?: Json | null
          marcas_e_parcerias?: Json | null
          marcas_proibidas?: Json | null
          marcas_representadas?: Json | null
          raw_interview_text?: string | null
          regras_de_decisao?: Json | null
          relacoes?: Json | null
          rotina_semanal?: Json | null
          topicos_de_conteudo?: Json | null
          updated_at?: string
          whitelist_collabs?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "influencer_persona_expanded_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_persona_expanded_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_pricing: {
        Row: {
          avg_reach_percentage: number | null
          created_at: string
          credibility_score: number | null
          custom_price_feed_post: number | null
          custom_price_feed_stories_pack: number | null
          custom_price_story: number | null
          custom_price_video_long: number | null
          custom_price_video_medium: number | null
          custom_price_video_short: number | null
          engagement_rate: number | null
          followers_count: number
          id: string
          influencer_id: string
          is_custom_pricing: boolean
          price_feed_post: number
          price_feed_stories_pack: number
          price_story: number
          price_video_long: number | null
          price_video_medium: number | null
          price_video_short: number | null
          updated_at: string
        }
        Insert: {
          avg_reach_percentage?: number | null
          created_at?: string
          credibility_score?: number | null
          custom_price_feed_post?: number | null
          custom_price_feed_stories_pack?: number | null
          custom_price_story?: number | null
          custom_price_video_long?: number | null
          custom_price_video_medium?: number | null
          custom_price_video_short?: number | null
          engagement_rate?: number | null
          followers_count?: number
          id?: string
          influencer_id: string
          is_custom_pricing?: boolean
          price_feed_post?: number
          price_feed_stories_pack?: number
          price_story?: number
          price_video_long?: number | null
          price_video_medium?: number | null
          price_video_short?: number | null
          updated_at?: string
        }
        Update: {
          avg_reach_percentage?: number | null
          created_at?: string
          credibility_score?: number | null
          custom_price_feed_post?: number | null
          custom_price_feed_stories_pack?: number | null
          custom_price_story?: number | null
          custom_price_video_long?: number | null
          custom_price_video_medium?: number | null
          custom_price_video_short?: number | null
          engagement_rate?: number | null
          followers_count?: number
          id?: string
          influencer_id?: string
          is_custom_pricing?: boolean
          price_feed_post?: number
          price_feed_stories_pack?: number
          price_story?: number
          price_video_long?: number | null
          price_video_medium?: number | null
          price_video_short?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_pricing_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_pricing_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_shareboost_links: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          influencer_id: string
          shareboost_account_id: string
        }
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          influencer_id: string
          shareboost_account_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          influencer_id?: string
          shareboost_account_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_shareboost_links_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_shareboost_links_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_shareboost_links_shareboost_account_id_fkey"
            columns: ["shareboost_account_id"]
            isOneToOne: false
            referencedRelation: "shareboost_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_simulated_metrics: {
        Row: {
          avg_reach_simulated: number
          avg_views_simulated: number
          created_at: string
          engagement_rate_simulated: number
          follower_count_simulated: number
          id: string
          influencer_id: string
          is_simulated: boolean
          tier: string
          updated_at: string
          variation_seed: number
        }
        Insert: {
          avg_reach_simulated?: number
          avg_views_simulated?: number
          created_at?: string
          engagement_rate_simulated?: number
          follower_count_simulated?: number
          id?: string
          influencer_id: string
          is_simulated?: boolean
          tier?: string
          updated_at?: string
          variation_seed?: number
        }
        Update: {
          avg_reach_simulated?: number
          avg_views_simulated?: number
          created_at?: string
          engagement_rate_simulated?: number
          follower_count_simulated?: number
          id?: string
          influencer_id?: string
          is_simulated?: boolean
          tier?: string
          updated_at?: string
          variation_seed?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_influencer"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "fk_influencer"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_subscriptions: {
        Row: {
          agreed_monthly_price: number | null
          brand_client_id: string | null
          created_at: string
          cycle_end: string
          cycle_start: string
          id: string
          influencer_id: string
          is_manual_payment: boolean | null
          last_payment_at: string | null
          plan_id: string
          status: string
          updated_at: string
          weekly_posts_limit: number
          weekly_stories_limit: number
          weekly_videos_limit: number
        }
        Insert: {
          agreed_monthly_price?: number | null
          brand_client_id?: string | null
          created_at?: string
          cycle_end?: string
          cycle_start?: string
          id?: string
          influencer_id: string
          is_manual_payment?: boolean | null
          last_payment_at?: string | null
          plan_id: string
          status?: string
          updated_at?: string
          weekly_posts_limit?: number
          weekly_stories_limit?: number
          weekly_videos_limit?: number
        }
        Update: {
          agreed_monthly_price?: number | null
          brand_client_id?: string | null
          created_at?: string
          cycle_end?: string
          cycle_start?: string
          id?: string
          influencer_id?: string
          is_manual_payment?: boolean | null
          last_payment_at?: string | null
          plan_id?: string
          status?: string
          updated_at?: string
          weekly_posts_limit?: number
          weekly_stories_limit?: number
          weekly_videos_limit?: number
        }
        Relationships: [
          {
            foreignKeyName: "influencer_subscriptions_brand_client_id_fkey"
            columns: ["brand_client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_subscriptions_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_subscriptions_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "influencer_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "brand_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_voice_profiles: {
        Row: {
          consent_confirmed: boolean | null
          consent_confirmed_at: string | null
          consent_confirmed_by: string | null
          created_at: string | null
          error_message: string | null
          id: string
          influencer_id: string
          is_active: boolean | null
          language: string | null
          last_test_audio_url: string | null
          sample_audio_url: string | null
          sample_audio_urls: Json | null
          status: string | null
          updated_at: string | null
          voice_id: string | null
          voice_name: string | null
          voice_provider: string
        }
        Insert: {
          consent_confirmed?: boolean | null
          consent_confirmed_at?: string | null
          consent_confirmed_by?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          influencer_id: string
          is_active?: boolean | null
          language?: string | null
          last_test_audio_url?: string | null
          sample_audio_url?: string | null
          sample_audio_urls?: Json | null
          status?: string | null
          updated_at?: string | null
          voice_id?: string | null
          voice_name?: string | null
          voice_provider?: string
        }
        Update: {
          consent_confirmed?: boolean | null
          consent_confirmed_at?: string | null
          consent_confirmed_by?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          influencer_id?: string
          is_active?: boolean | null
          language?: string | null
          last_test_audio_url?: string | null
          sample_audio_url?: string | null
          sample_audio_urls?: Json | null
          status?: string | null
          updated_at?: string | null
          voice_id?: string | null
          voice_name?: string | null
          voice_provider?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_voice_profiles_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_voice_profiles_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_weekly_slots: {
        Row: {
          created_at: string
          id: string
          influencer_id: string
          posts_limit: number
          posts_used: number
          stories_limit: number
          stories_used: number
          updated_at: string
          videos_limit: number
          videos_used: number
          week_key: string
        }
        Insert: {
          created_at?: string
          id?: string
          influencer_id: string
          posts_limit?: number
          posts_used?: number
          stories_limit?: number
          stories_used?: number
          updated_at?: string
          videos_limit?: number
          videos_used?: number
          week_key: string
        }
        Update: {
          created_at?: string
          id?: string
          influencer_id?: string
          posts_limit?: number
          posts_used?: number
          stories_limit?: number
          stories_used?: number
          updated_at?: string
          videos_limit?: number
          videos_used?: number
          week_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "influencer_weekly_slots_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "influencer_weekly_slots_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      influencers: {
        Row: {
          allow_collabs: boolean | null
          anchor_face_url: string | null
          anchor_images: Json | null
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          auto_approve_enabled: boolean
          auto_publish_enabled: boolean
          auto_publish_provider: string
          auto_publish_updated_at: string | null
          auto_publish_updated_by: string | null
          billing_method: string | null
          brand_client_id: string | null
          content_mix_profile: string
          content_plan: Json | null
          content_plan_generated_at: string | null
          content_plan_source: string | null
          country_focus: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_reason: string | null
          gender: string | null
          handle: string
          id: string
          identity_descriptor: string | null
          identity_images: Json | null
          identity_negative_prompt: string | null
          identity_pack_status: string | null
          identity_reference_url: string | null
          identity_seed: number | null
          influencer_type: Database["public"]["Enums"]["influencer_type"]
          is_available_for_campaigns: boolean | null
          is_public: boolean
          language: string | null
          last_billing_date: string | null
          last_video_mode: string | null
          name: string
          next_billing_date: string | null
          niche: Database["public"]["Enums"]["niche_type"]
          notes: string | null
          owner_type: string | null
          posting_frequency: Database["public"]["Enums"]["posting_frequency_type"]
          posting_window_end: string | null
          posting_window_start: string | null
          preferred_formats: string[] | null
          profile_photo_prompt: string | null
          profile_photo_provider: string | null
          profile_photo_status: string | null
          profile_photo_url: string | null
          risk_level: Database["public"]["Enums"]["risk_level_type"]
          show_in_content_factory: boolean
          show_in_instagram_cards: boolean
          similarity_threshold: number | null
          status: Database["public"]["Enums"]["influencer_status_type"]
          subscription_plan: string | null
          subscription_status: string | null
          subscription_valid_until: string | null
          timezone: string | null
          tone: string | null
          user_description: string | null
        }
        Insert: {
          allow_collabs?: boolean | null
          anchor_face_url?: string | null
          anchor_images?: Json | null
          approved_at?: string | null
          approved_by?: string | null
          archived_at?: string | null
          auto_approve_enabled?: boolean
          auto_publish_enabled?: boolean
          auto_publish_provider?: string
          auto_publish_updated_at?: string | null
          auto_publish_updated_by?: string | null
          billing_method?: string | null
          brand_client_id?: string | null
          content_mix_profile?: string
          content_plan?: Json | null
          content_plan_generated_at?: string | null
          content_plan_source?: string | null
          country_focus?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_reason?: string | null
          gender?: string | null
          handle: string
          id?: string
          identity_descriptor?: string | null
          identity_images?: Json | null
          identity_negative_prompt?: string | null
          identity_pack_status?: string | null
          identity_reference_url?: string | null
          identity_seed?: number | null
          influencer_type?: Database["public"]["Enums"]["influencer_type"]
          is_available_for_campaigns?: boolean | null
          is_public?: boolean
          language?: string | null
          last_billing_date?: string | null
          last_video_mode?: string | null
          name: string
          next_billing_date?: string | null
          niche: Database["public"]["Enums"]["niche_type"]
          notes?: string | null
          owner_type?: string | null
          posting_frequency?: Database["public"]["Enums"]["posting_frequency_type"]
          posting_window_end?: string | null
          posting_window_start?: string | null
          preferred_formats?: string[] | null
          profile_photo_prompt?: string | null
          profile_photo_provider?: string | null
          profile_photo_status?: string | null
          profile_photo_url?: string | null
          risk_level?: Database["public"]["Enums"]["risk_level_type"]
          show_in_content_factory?: boolean
          show_in_instagram_cards?: boolean
          similarity_threshold?: number | null
          status?: Database["public"]["Enums"]["influencer_status_type"]
          subscription_plan?: string | null
          subscription_status?: string | null
          subscription_valid_until?: string | null
          timezone?: string | null
          tone?: string | null
          user_description?: string | null
        }
        Update: {
          allow_collabs?: boolean | null
          anchor_face_url?: string | null
          anchor_images?: Json | null
          approved_at?: string | null
          approved_by?: string | null
          archived_at?: string | null
          auto_approve_enabled?: boolean
          auto_publish_enabled?: boolean
          auto_publish_provider?: string
          auto_publish_updated_at?: string | null
          auto_publish_updated_by?: string | null
          billing_method?: string | null
          brand_client_id?: string | null
          content_mix_profile?: string
          content_plan?: Json | null
          content_plan_generated_at?: string | null
          content_plan_source?: string | null
          country_focus?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_reason?: string | null
          gender?: string | null
          handle?: string
          id?: string
          identity_descriptor?: string | null
          identity_images?: Json | null
          identity_negative_prompt?: string | null
          identity_pack_status?: string | null
          identity_reference_url?: string | null
          identity_seed?: number | null
          influencer_type?: Database["public"]["Enums"]["influencer_type"]
          is_available_for_campaigns?: boolean | null
          is_public?: boolean
          language?: string | null
          last_billing_date?: string | null
          last_video_mode?: string | null
          name?: string
          next_billing_date?: string | null
          niche?: Database["public"]["Enums"]["niche_type"]
          notes?: string | null
          owner_type?: string | null
          posting_frequency?: Database["public"]["Enums"]["posting_frequency_type"]
          posting_window_end?: string | null
          posting_window_start?: string | null
          preferred_formats?: string[] | null
          profile_photo_prompt?: string | null
          profile_photo_provider?: string | null
          profile_photo_status?: string | null
          profile_photo_url?: string | null
          risk_level?: Database["public"]["Enums"]["risk_level_type"]
          show_in_content_factory?: boolean
          show_in_instagram_cards?: boolean
          similarity_threshold?: number | null
          status?: Database["public"]["Enums"]["influencer_status_type"]
          subscription_plan?: string | null
          subscription_status?: string | null
          subscription_valid_until?: string | null
          timezone?: string | null
          tone?: string | null
          user_description?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "influencers_brand_client_id_fkey"
            columns: ["brand_client_id"]
            isOneToOne: false
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      instagram_accounts: {
        Row: {
          access_token: string
          created_at: string
          id: string
          ig_user_id: string
          ig_username: string | null
          influencer_id: string
          is_connected: boolean
          last_error: string | null
          page_id: string | null
          token_expires_at: string | null
          updated_at: string
        }
        Insert: {
          access_token: string
          created_at?: string
          id?: string
          ig_user_id: string
          ig_username?: string | null
          influencer_id: string
          is_connected?: boolean
          last_error?: string | null
          page_id?: string | null
          token_expires_at?: string | null
          updated_at?: string
        }
        Update: {
          access_token?: string
          created_at?: string
          id?: string
          ig_user_id?: string
          ig_username?: string | null
          influencer_id?: string
          is_connected?: boolean
          last_error?: string | null
          page_id?: string | null
          token_expires_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "instagram_accounts_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "instagram_accounts_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      instagram_api_capabilities: {
        Row: {
          api_endpoint: string | null
          capability_category: string
          capability_key: string
          capability_name: string
          created_at: string
          documentation_url: string | null
          id: string
          is_enabled: boolean | null
          notes: string | null
          rate_limit_per_day: number | null
          rate_limit_per_hour: number | null
          required_permissions: string[] | null
          requires_approval: boolean | null
        }
        Insert: {
          api_endpoint?: string | null
          capability_category: string
          capability_key: string
          capability_name: string
          created_at?: string
          documentation_url?: string | null
          id?: string
          is_enabled?: boolean | null
          notes?: string | null
          rate_limit_per_day?: number | null
          rate_limit_per_hour?: number | null
          required_permissions?: string[] | null
          requires_approval?: boolean | null
        }
        Update: {
          api_endpoint?: string | null
          capability_category?: string
          capability_key?: string
          capability_name?: string
          created_at?: string
          documentation_url?: string | null
          id?: string
          is_enabled?: boolean | null
          notes?: string | null
          rate_limit_per_day?: number | null
          rate_limit_per_hour?: number | null
          required_permissions?: string[] | null
          requires_approval?: boolean | null
        }
        Relationships: []
      }
      interaction_history: {
        Row: {
          action_taken: string | null
          action_taken_at: string | null
          content_item_id: string | null
          created_at: string
          direction: string | null
          external_user_data: Json | null
          external_user_id: string | null
          external_username: string | null
          id: string
          influencer_id: string
          interaction_content: string | null
          interaction_type: string
          platform: string | null
          raw_data: Json | null
          status: string | null
        }
        Insert: {
          action_taken?: string | null
          action_taken_at?: string | null
          content_item_id?: string | null
          created_at?: string
          direction?: string | null
          external_user_data?: Json | null
          external_user_id?: string | null
          external_username?: string | null
          id?: string
          influencer_id: string
          interaction_content?: string | null
          interaction_type: string
          platform?: string | null
          raw_data?: Json | null
          status?: string | null
        }
        Update: {
          action_taken?: string | null
          action_taken_at?: string | null
          content_item_id?: string | null
          created_at?: string
          direction?: string | null
          external_user_data?: Json | null
          external_user_id?: string | null
          external_username?: string | null
          id?: string
          influencer_id?: string
          interaction_content?: string | null
          interaction_type?: string
          platform?: string | null
          raw_data?: Json | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "interaction_history_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interaction_history_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "interaction_history_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      interaction_intents: {
        Row: {
          ai_generated_at: string | null
          ai_model_used: string | null
          ai_reasoning: string | null
          approved_at: string | null
          approved_by: string | null
          content_item_id: string | null
          created_at: string
          executed_at: string | null
          execution_result: Json | null
          expires_at: string | null
          external_user_data: Json | null
          external_user_id: string | null
          external_username: string | null
          final_media_url: string | null
          final_text: string | null
          id: string
          influencer_id: string
          intent_type: string
          notes: string | null
          original_content: string | null
          original_content_id: string | null
          original_platform: string | null
          platform_response_id: string | null
          priority: string
          status: string
          suggested_media_url: string | null
          suggested_text: string | null
          trigger_interaction_id: string | null
          trigger_rule_id: string | null
          trigger_type: string | null
          updated_at: string
        }
        Insert: {
          ai_generated_at?: string | null
          ai_model_used?: string | null
          ai_reasoning?: string | null
          approved_at?: string | null
          approved_by?: string | null
          content_item_id?: string | null
          created_at?: string
          executed_at?: string | null
          execution_result?: Json | null
          expires_at?: string | null
          external_user_data?: Json | null
          external_user_id?: string | null
          external_username?: string | null
          final_media_url?: string | null
          final_text?: string | null
          id?: string
          influencer_id: string
          intent_type: string
          notes?: string | null
          original_content?: string | null
          original_content_id?: string | null
          original_platform?: string | null
          platform_response_id?: string | null
          priority?: string
          status?: string
          suggested_media_url?: string | null
          suggested_text?: string | null
          trigger_interaction_id?: string | null
          trigger_rule_id?: string | null
          trigger_type?: string | null
          updated_at?: string
        }
        Update: {
          ai_generated_at?: string | null
          ai_model_used?: string | null
          ai_reasoning?: string | null
          approved_at?: string | null
          approved_by?: string | null
          content_item_id?: string | null
          created_at?: string
          executed_at?: string | null
          execution_result?: Json | null
          expires_at?: string | null
          external_user_data?: Json | null
          external_user_id?: string | null
          external_username?: string | null
          final_media_url?: string | null
          final_text?: string | null
          id?: string
          influencer_id?: string
          intent_type?: string
          notes?: string | null
          original_content?: string | null
          original_content_id?: string | null
          original_platform?: string | null
          platform_response_id?: string | null
          priority?: string
          status?: string
          suggested_media_url?: string | null
          suggested_text?: string | null
          trigger_interaction_id?: string | null
          trigger_rule_id?: string | null
          trigger_type?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "interaction_intents_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interaction_intents_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "interaction_intents_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interaction_intents_trigger_interaction_id_fkey"
            columns: ["trigger_interaction_id"]
            isOneToOne: false
            referencedRelation: "interaction_history"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interaction_intents_trigger_rule_id_fkey"
            columns: ["trigger_rule_id"]
            isOneToOne: false
            referencedRelation: "interaction_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      interaction_rules: {
        Row: {
          action_config: Json | null
          conditions: Json | null
          created_at: string
          description: string | null
          id: string
          influencer_id: string
          is_active: boolean | null
          priority: number | null
          suggested_action: string
          trigger_type: string
          updated_at: string
        }
        Insert: {
          action_config?: Json | null
          conditions?: Json | null
          created_at?: string
          description?: string | null
          id?: string
          influencer_id: string
          is_active?: boolean | null
          priority?: number | null
          suggested_action: string
          trigger_type: string
          updated_at?: string
        }
        Update: {
          action_config?: Json | null
          conditions?: Json | null
          created_at?: string
          description?: string | null
          id?: string
          influencer_id?: string
          is_active?: boolean | null
          priority?: number | null
          suggested_action?: string
          trigger_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "interaction_rules_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "interaction_rules_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      owner_earnings: {
        Row: {
          amount: number
          campaign_id: string
          campaign_influencer_id: string
          created_at: string
          credited_at: string | null
          id: string
          influencer_id: string
          paid_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          amount?: number
          campaign_id: string
          campaign_influencer_id: string
          created_at?: string
          credited_at?: string | null
          id?: string
          influencer_id: string
          paid_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          campaign_id?: string
          campaign_influencer_id?: string
          created_at?: string
          credited_at?: string | null
          id?: string
          influencer_id?: string
          paid_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "owner_earnings_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "owner_earnings_campaign_influencer_id_fkey"
            columns: ["campaign_influencer_id"]
            isOneToOne: false
            referencedRelation: "campaign_influencers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "owner_earnings_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "owner_earnings_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      personas: {
        Row: {
          adjustment_count: number | null
          behavioral_limits: string | null
          bio: string | null
          content_pillars: Json | null
          cta_style: string | null
          do_list: string | null
          dont_list: string | null
          forbidden_topics: string | null
          growth_strategy: string | null
          hashtag_rules: string | null
          id: string
          influencer_id: string
          interaction_level: string | null
          language: string | null
          locale_notes: string | null
          persona_adjustments: Json | null
          persona_core_locked: boolean | null
          persona_core_locked_at: string | null
          personality: string | null
          secondary_language: string | null
          updated_at: string
          visual_guidelines: string | null
          voice_style: string | null
        }
        Insert: {
          adjustment_count?: number | null
          behavioral_limits?: string | null
          bio?: string | null
          content_pillars?: Json | null
          cta_style?: string | null
          do_list?: string | null
          dont_list?: string | null
          forbidden_topics?: string | null
          growth_strategy?: string | null
          hashtag_rules?: string | null
          id?: string
          influencer_id: string
          interaction_level?: string | null
          language?: string | null
          locale_notes?: string | null
          persona_adjustments?: Json | null
          persona_core_locked?: boolean | null
          persona_core_locked_at?: string | null
          personality?: string | null
          secondary_language?: string | null
          updated_at?: string
          visual_guidelines?: string | null
          voice_style?: string | null
        }
        Update: {
          adjustment_count?: number | null
          behavioral_limits?: string | null
          bio?: string | null
          content_pillars?: Json | null
          cta_style?: string | null
          do_list?: string | null
          dont_list?: string | null
          forbidden_topics?: string | null
          growth_strategy?: string | null
          hashtag_rules?: string | null
          id?: string
          influencer_id?: string
          interaction_level?: string | null
          language?: string | null
          locale_notes?: string | null
          persona_adjustments?: Json | null
          persona_core_locked?: boolean | null
          persona_core_locked_at?: string | null
          personality?: string | null
          secondary_language?: string | null
          updated_at?: string
          visual_guidelines?: string | null
          voice_style?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "personas_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "personas_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_connections: {
        Row: {
          access_token: string | null
          channel_name: string | null
          connection_metadata: Json | null
          created_at: string
          id: string
          influencer_id: string
          is_connected: boolean
          is_enabled: boolean
          last_error: string | null
          last_sync_at: string | null
          platform: string
          platform_user_id: string | null
          platform_username: string | null
          refresh_token: string | null
          token_expires_at: string | null
          updated_at: string
        }
        Insert: {
          access_token?: string | null
          channel_name?: string | null
          connection_metadata?: Json | null
          created_at?: string
          id?: string
          influencer_id: string
          is_connected?: boolean
          is_enabled?: boolean
          last_error?: string | null
          last_sync_at?: string | null
          platform: string
          platform_user_id?: string | null
          platform_username?: string | null
          refresh_token?: string | null
          token_expires_at?: string | null
          updated_at?: string
        }
        Update: {
          access_token?: string | null
          channel_name?: string | null
          connection_metadata?: Json | null
          created_at?: string
          id?: string
          influencer_id?: string
          is_connected?: boolean
          is_enabled?: boolean
          last_error?: string | null
          last_sync_at?: string | null
          platform?: string
          platform_user_id?: string | null
          platform_username?: string | null
          refresh_token?: string | null
          token_expires_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      posting_rules: {
        Row: {
          allowed_window_end: string
          allowed_window_start: string
          auto_publish_enabled: boolean
          backlog_mode_enabled: boolean
          backlog_only: boolean
          backlog_posts_per_day: number
          backlog_reels_per_week: number
          backlog_stories_per_day: number
          backlog_window_end: string
          backlog_window_start: string
          created_at: string
          id: string
          influencer_id: string
          min_hours_between_posts: number
          paused: boolean
          posts_per_day: number
          reels_per_week: number
          stories_per_day: number
          timezone: string
          updated_at: string
        }
        Insert: {
          allowed_window_end?: string
          allowed_window_start?: string
          auto_publish_enabled?: boolean
          backlog_mode_enabled?: boolean
          backlog_only?: boolean
          backlog_posts_per_day?: number
          backlog_reels_per_week?: number
          backlog_stories_per_day?: number
          backlog_window_end?: string
          backlog_window_start?: string
          created_at?: string
          id?: string
          influencer_id: string
          min_hours_between_posts?: number
          paused?: boolean
          posts_per_day?: number
          reels_per_week?: number
          stories_per_day?: number
          timezone?: string
          updated_at?: string
        }
        Update: {
          allowed_window_end?: string
          allowed_window_start?: string
          auto_publish_enabled?: boolean
          backlog_mode_enabled?: boolean
          backlog_only?: boolean
          backlog_posts_per_day?: number
          backlog_reels_per_week?: number
          backlog_stories_per_day?: number
          backlog_window_end?: string
          backlog_window_start?: string
          created_at?: string
          id?: string
          influencer_id?: string
          min_hours_between_posts?: number
          paused?: boolean
          posts_per_day?: number
          reels_per_week?: number
          stories_per_day?: number
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "posting_rules_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "posting_rules_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      publish_jobs: {
        Row: {
          api_message: string | null
          api_response_summary: string | null
          attempts: number
          confirmation_source: string | null
          content_item_id: string
          created_at: string
          error_code: string | null
          error_response_summary: string | null
          finished_at: string | null
          function_name: string | null
          http_status: number | null
          id: string
          influencer_id: string
          last_checked_at: string | null
          last_error: string | null
          lc_post_id: string | null
          next_poll_at: string | null
          platform: string
          platform_permalink: string | null
          platform_post_id: string | null
          post_fingerprint: string | null
          request_id: string | null
          shareboost_account_id: string | null
          shareboost_profile_id: string | null
          started_at: string | null
          state_transition: string | null
          status: string
          target_platform: string | null
          trace_id: string | null
          updated_at: string
        }
        Insert: {
          api_message?: string | null
          api_response_summary?: string | null
          attempts?: number
          confirmation_source?: string | null
          content_item_id: string
          created_at?: string
          error_code?: string | null
          error_response_summary?: string | null
          finished_at?: string | null
          function_name?: string | null
          http_status?: number | null
          id?: string
          influencer_id: string
          last_checked_at?: string | null
          last_error?: string | null
          lc_post_id?: string | null
          next_poll_at?: string | null
          platform?: string
          platform_permalink?: string | null
          platform_post_id?: string | null
          post_fingerprint?: string | null
          request_id?: string | null
          shareboost_account_id?: string | null
          shareboost_profile_id?: string | null
          started_at?: string | null
          state_transition?: string | null
          status?: string
          target_platform?: string | null
          trace_id?: string | null
          updated_at?: string
        }
        Update: {
          api_message?: string | null
          api_response_summary?: string | null
          attempts?: number
          confirmation_source?: string | null
          content_item_id?: string
          created_at?: string
          error_code?: string | null
          error_response_summary?: string | null
          finished_at?: string | null
          function_name?: string | null
          http_status?: number | null
          id?: string
          influencer_id?: string
          last_checked_at?: string | null
          last_error?: string | null
          lc_post_id?: string | null
          next_poll_at?: string | null
          platform?: string
          platform_permalink?: string | null
          platform_post_id?: string | null
          post_fingerprint?: string | null
          request_id?: string | null
          shareboost_account_id?: string | null
          shareboost_profile_id?: string | null
          started_at?: string | null
          state_transition?: string | null
          status?: string
          target_platform?: string | null
          trace_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "publish_jobs_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publish_jobs_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "publish_jobs_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      safety_rules: {
        Row: {
          cooldown_on_spike: boolean
          id: string
          influencer_id: string
          max_posts_per_day: number
          max_replies_per_day: number
          pause_reason: string | null
          reply_delay_max_seconds: number
          reply_delay_min_seconds: number
          spike_threshold_percent: number
          updated_at: string
        }
        Insert: {
          cooldown_on_spike?: boolean
          id?: string
          influencer_id: string
          max_posts_per_day?: number
          max_replies_per_day?: number
          pause_reason?: string | null
          reply_delay_max_seconds?: number
          reply_delay_min_seconds?: number
          spike_threshold_percent?: number
          updated_at?: string
        }
        Update: {
          cooldown_on_spike?: boolean
          id?: string
          influencer_id?: string
          max_posts_per_day?: number
          max_replies_per_day?: number
          pause_reason?: string | null
          reply_delay_max_seconds?: number
          reply_delay_min_seconds?: number
          spike_threshold_percent?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "safety_rules_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "safety_rules_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: true
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          auto_approve_all: boolean | null
          auto_execution_enabled: boolean
          auto_generate_content: boolean
          auto_generate_visual: boolean
          auto_schedule_posts: boolean
          automation_enabled: boolean
          b2b_brand_clients_enabled: boolean | null
          b2b_marketplace_collabs_enabled: boolean | null
          b2b_payments_enabled: boolean | null
          b2c_credits_balance: number
          b2c_credits_used: number
          b2c_sandbox_mode: boolean
          content_audit_mode: boolean
          content_factory_enabled: boolean
          created_at: string
          default_influencer_language: string
          default_video_duration_seconds: number | null
          default_visual_mix_profile: string
          economy_mode: boolean
          elevenlabs_enabled: boolean | null
          enable_video_generation: boolean
          execution_mode: string
          feature_agency_module: boolean
          feature_brand_guide: boolean
          feature_briefs: boolean
          feature_contracts: boolean
          feature_creative_bank: boolean
          feature_influencer_life: boolean
          id: string
          identity_audit_enabled: boolean | null
          identity_guardrails_enabled: boolean | null
          max_caption_chars_long: number
          max_caption_chars_medium: number
          max_caption_chars_short: number
          max_instagram_posts_per_hour: number
          max_visual_jobs_per_run: number
          n8n_integration_enabled: boolean
          n8n_webhook_url: string | null
          pause_reason: string | null
          paused_at: string | null
          platform_language: string
          reel_script_chars: number
          runway_enabled: boolean | null
          scheduler_enabled: boolean
          sim_metrics_enabled: boolean
          sim_metrics_speed: string
          story_screen_chars: number
          talking_head_similarity_min: number | null
          updated_at: string
          video_daily_cap_per_influencer: number | null
          video_execution_mode: string | null
          video_generation_enabled: boolean | null
          video_merge_enabled: boolean | null
          visual_factory_enabled: boolean
          visual_provider_default: string
        }
        Insert: {
          auto_approve_all?: boolean | null
          auto_execution_enabled?: boolean
          auto_generate_content?: boolean
          auto_generate_visual?: boolean
          auto_schedule_posts?: boolean
          automation_enabled?: boolean
          b2b_brand_clients_enabled?: boolean | null
          b2b_marketplace_collabs_enabled?: boolean | null
          b2b_payments_enabled?: boolean | null
          b2c_credits_balance?: number
          b2c_credits_used?: number
          b2c_sandbox_mode?: boolean
          content_audit_mode?: boolean
          content_factory_enabled?: boolean
          created_at?: string
          default_influencer_language?: string
          default_video_duration_seconds?: number | null
          default_visual_mix_profile?: string
          economy_mode?: boolean
          elevenlabs_enabled?: boolean | null
          enable_video_generation?: boolean
          execution_mode?: string
          feature_agency_module?: boolean
          feature_brand_guide?: boolean
          feature_briefs?: boolean
          feature_contracts?: boolean
          feature_creative_bank?: boolean
          feature_influencer_life?: boolean
          id?: string
          identity_audit_enabled?: boolean | null
          identity_guardrails_enabled?: boolean | null
          max_caption_chars_long?: number
          max_caption_chars_medium?: number
          max_caption_chars_short?: number
          max_instagram_posts_per_hour?: number
          max_visual_jobs_per_run?: number
          n8n_integration_enabled?: boolean
          n8n_webhook_url?: string | null
          pause_reason?: string | null
          paused_at?: string | null
          platform_language?: string
          reel_script_chars?: number
          runway_enabled?: boolean | null
          scheduler_enabled?: boolean
          sim_metrics_enabled?: boolean
          sim_metrics_speed?: string
          story_screen_chars?: number
          talking_head_similarity_min?: number | null
          updated_at?: string
          video_daily_cap_per_influencer?: number | null
          video_execution_mode?: string | null
          video_generation_enabled?: boolean | null
          video_merge_enabled?: boolean | null
          visual_factory_enabled?: boolean
          visual_provider_default?: string
        }
        Update: {
          auto_approve_all?: boolean | null
          auto_execution_enabled?: boolean
          auto_generate_content?: boolean
          auto_generate_visual?: boolean
          auto_schedule_posts?: boolean
          automation_enabled?: boolean
          b2b_brand_clients_enabled?: boolean | null
          b2b_marketplace_collabs_enabled?: boolean | null
          b2b_payments_enabled?: boolean | null
          b2c_credits_balance?: number
          b2c_credits_used?: number
          b2c_sandbox_mode?: boolean
          content_audit_mode?: boolean
          content_factory_enabled?: boolean
          created_at?: string
          default_influencer_language?: string
          default_video_duration_seconds?: number | null
          default_visual_mix_profile?: string
          economy_mode?: boolean
          elevenlabs_enabled?: boolean | null
          enable_video_generation?: boolean
          execution_mode?: string
          feature_agency_module?: boolean
          feature_brand_guide?: boolean
          feature_briefs?: boolean
          feature_contracts?: boolean
          feature_creative_bank?: boolean
          feature_influencer_life?: boolean
          id?: string
          identity_audit_enabled?: boolean | null
          identity_guardrails_enabled?: boolean | null
          max_caption_chars_long?: number
          max_caption_chars_medium?: number
          max_caption_chars_short?: number
          max_instagram_posts_per_hour?: number
          max_visual_jobs_per_run?: number
          n8n_integration_enabled?: boolean
          n8n_webhook_url?: string | null
          pause_reason?: string | null
          paused_at?: string | null
          platform_language?: string
          reel_script_chars?: number
          runway_enabled?: boolean | null
          scheduler_enabled?: boolean
          sim_metrics_enabled?: boolean
          sim_metrics_speed?: string
          story_screen_chars?: number
          talking_head_similarity_min?: number | null
          updated_at?: string
          video_daily_cap_per_influencer?: number | null
          video_execution_mode?: string | null
          video_generation_enabled?: boolean | null
          video_merge_enabled?: boolean | null
          visual_factory_enabled?: boolean
          visual_provider_default?: string
        }
        Relationships: []
      }
      shareboost_accounts: {
        Row: {
          account_id: string
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          integration_id: string
          last_analytics_error: string | null
          last_analytics_status: string | null
          last_analytics_sync_at: string | null
          last_analytics_trace_id: string | null
          meta: Json | null
          platform: string
          shareboost_profile_id: string | null
        }
        Insert: {
          account_id: string
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          integration_id: string
          last_analytics_error?: string | null
          last_analytics_status?: string | null
          last_analytics_sync_at?: string | null
          last_analytics_trace_id?: string | null
          meta?: Json | null
          platform?: string
          shareboost_profile_id?: string | null
        }
        Update: {
          account_id?: string
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          integration_id?: string
          last_analytics_error?: string | null
          last_analytics_status?: string | null
          last_analytics_sync_at?: string | null
          last_analytics_trace_id?: string | null
          meta?: Json | null
          platform?: string
          shareboost_profile_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shareboost_accounts_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "shareboost_integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      shareboost_integrations: {
        Row: {
          access_token: string
          brand_client_id: string
          created_at: string
          id: string
          is_active: boolean
          last_synced_at: string | null
          location_id: string
          updated_at: string
        }
        Insert: {
          access_token: string
          brand_client_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          last_synced_at?: string | null
          location_id: string
          updated_at?: string
        }
        Update: {
          access_token?: string
          brand_client_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          last_synced_at?: string | null
          location_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shareboost_integrations_brand_client_id_fkey"
            columns: ["brand_client_id"]
            isOneToOne: true
            referencedRelation: "brand_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          posts_per_week: number
          price_cents: number
          reels_per_month: number | null
          static_posts_per_month: number | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          id: string
          is_active?: boolean
          name: string
          posts_per_week: number
          price_cents: number
          reels_per_month?: number | null
          static_posts_per_month?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          posts_per_week?: number
          price_cents?: number
          reels_per_month?: number | null
          static_posts_per_month?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      system_alerts: {
        Row: {
          alert_type: string
          created_at: string
          id: string
          is_read: boolean
          is_resolved: boolean
          message: string
          metadata: Json | null
          read_at: string | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          title: string
          updated_at: string
        }
        Insert: {
          alert_type?: string
          created_at?: string
          id?: string
          is_read?: boolean
          is_resolved?: boolean
          message: string
          metadata?: Json | null
          read_at?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          title: string
          updated_at?: string
        }
        Update: {
          alert_type?: string
          created_at?: string
          id?: string
          is_read?: boolean
          is_resolved?: boolean
          message?: string
          metadata?: Json | null
          read_at?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          created_at: string
          description: string | null
          key: string
          updated_at: string
          value: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          created_at?: string
          description?: string | null
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_wallets: {
        Row: {
          balance_cents: number
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          balance_cents?: number
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          balance_cents?: number
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      video_jobs: {
        Row: {
          aspect_ratio: string | null
          attempts: number | null
          audio_script_text: string | null
          audio_url: string | null
          campaign_id: string | null
          content_id: string | null
          created_at: string | null
          duration_seconds: number | null
          error_code: string | null
          error_message: string | null
          final_video_url: string | null
          id: string
          influencer_id: string
          prompt_text: string | null
          provider: string
          raw_video_url: string | null
          runway_task_id: string | null
          script_duration_estimated_seconds: number | null
          status: string
          updated_at: string | null
          video_mode: string | null
        }
        Insert: {
          aspect_ratio?: string | null
          attempts?: number | null
          audio_script_text?: string | null
          audio_url?: string | null
          campaign_id?: string | null
          content_id?: string | null
          created_at?: string | null
          duration_seconds?: number | null
          error_code?: string | null
          error_message?: string | null
          final_video_url?: string | null
          id?: string
          influencer_id: string
          prompt_text?: string | null
          provider?: string
          raw_video_url?: string | null
          runway_task_id?: string | null
          script_duration_estimated_seconds?: number | null
          status?: string
          updated_at?: string | null
          video_mode?: string | null
        }
        Update: {
          aspect_ratio?: string | null
          attempts?: number | null
          audio_script_text?: string | null
          audio_url?: string | null
          campaign_id?: string | null
          content_id?: string | null
          created_at?: string | null
          duration_seconds?: number | null
          error_code?: string | null
          error_message?: string | null
          final_video_url?: string | null
          id?: string
          influencer_id?: string
          prompt_text?: string | null
          provider?: string
          raw_video_url?: string | null
          runway_task_id?: string | null
          script_duration_estimated_seconds?: number | null
          status?: string
          updated_at?: string | null
          video_mode?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "video_jobs_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_jobs_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_jobs_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "video_jobs_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      visual_jobs: {
        Row: {
          attempts: number
          content_item_id: string
          created_at: string
          id: string
          influencer_id: string
          last_error: string | null
          provider: string | null
          status: string
          updated_at: string
        }
        Insert: {
          attempts?: number
          content_item_id: string
          created_at?: string
          id?: string
          influencer_id: string
          last_error?: string | null
          provider?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          content_item_id?: string
          created_at?: string
          id?: string
          influencer_id?: string
          last_error?: string | null
          provider?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "visual_jobs_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: true
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visual_jobs_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "visual_jobs_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      waiting_list: {
        Row: {
          company_name: string | null
          created_at: string
          first_name: string
          id: string
          instagram: string | null
          last_name: string
          message: string | null
          notes: string | null
          source: string | null
          status: string | null
          updated_at: string
          website: string | null
          whatsapp: string
        }
        Insert: {
          company_name?: string | null
          created_at?: string
          first_name: string
          id?: string
          instagram?: string | null
          last_name: string
          message?: string | null
          notes?: string | null
          source?: string | null
          status?: string | null
          updated_at?: string
          website?: string | null
          whatsapp: string
        }
        Update: {
          company_name?: string | null
          created_at?: string
          first_name?: string
          id?: string
          instagram?: string | null
          last_name?: string
          message?: string | null
          notes?: string | null
          source?: string | null
          status?: string | null
          updated_at?: string
          website?: string | null
          whatsapp?: string
        }
        Relationships: []
      }
      wallet_transactions: {
        Row: {
          amount_cents: number
          balance_after_cents: number
          created_at: string
          description: string
          id: string
          influencer_id: string | null
          reference_id: string | null
          transaction_type: string
          user_id: string
        }
        Insert: {
          amount_cents: number
          balance_after_cents: number
          created_at?: string
          description: string
          id?: string
          influencer_id?: string | null
          reference_id?: string | null
          transaction_type: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          balance_after_cents?: number
          created_at?: string
          description?: string
          id?: string
          influencer_id?: string | null
          reference_id?: string | null
          transaction_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "wallet_transactions_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      influencer_metrics_current: {
        Row: {
          comments_7d: number | null
          engagement_rate: number | null
          followers_count: number | null
          following_count: number | null
          handle: string | null
          impressions_7d: number | null
          influencer_id: string | null
          language: string | null
          likes_7d: number | null
          metrics_updated_at: string | null
          name: string | null
          niche: Database["public"]["Enums"]["niche_type"] | null
          posts_count: number | null
          profile_photo_url: string | null
          profile_visits_7d: number | null
          reach_7d: number | null
          saves_7d: number | null
          shares_7d: number | null
          status: Database["public"]["Enums"]["influencer_status_type"] | null
          tier: string | null
        }
        Relationships: []
      }
      pending_intents_view: {
        Row: {
          created_at: string | null
          expires_at: string | null
          expiring_soon: boolean | null
          external_username: string | null
          final_text: string | null
          hours_pending: number | null
          id: string | null
          influencer_handle: string | null
          influencer_id: string | null
          influencer_name: string | null
          intent_type: string | null
          original_content: string | null
          priority: string | null
          status: string | null
          suggested_text: string | null
          trigger_type: string | null
          updated_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "interaction_intents_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencer_metrics_current"
            referencedColumns: ["influencer_id"]
          },
          {
            foreignKeyName: "interaction_intents_influencer_id_fkey"
            columns: ["influencer_id"]
            isOneToOne: false
            referencedRelation: "influencers"
            referencedColumns: ["id"]
          },
        ]
      }
      user_assets_summary: {
        Row: {
          campaigns_count: number | null
          has_campaigns: boolean | null
          has_influencers: boolean | null
          influencers_count: number | null
          last_campaign_created_at: string | null
          last_influencer_created_at: string | null
          user_id: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      auto_approve_content: {
        Args: { _content_id: string; _influencer_id: string }
        Returns: Json
      }
      calculate_suggested_prices: {
        Args: {
          p_credibility: number
          p_engagement: number
          p_followers: number
          p_niche: string
          p_reach_pct: number
        }
        Returns: {
          price_feed: number
          price_pack: number
          price_story: number
          price_video_long: number
          price_video_medium: number
          price_video_short: number
        }[]
      }
      can_access_campaign: {
        Args: { _campaign_id: string; _user_id: string }
        Returns: boolean
      }
      check_weekly_slot_available: {
        Args: { _content_type: string; _influencer_id: string }
        Returns: boolean
      }
      consume_weekly_slot: {
        Args: { _content_type: string; _influencer_id: string }
        Returns: boolean
      }
      debit_content_delivery: {
        Args: {
          _client_id?: string
          _content_id: string
          _content_type: string
          _influencer_id: string
          _source?: string
        }
        Returns: Json
      }
      get_brand_client_id: { Args: { _user_id: string }; Returns: string }
      get_brand_credit_balance: {
        Args: {
          _brand_client_id: string
          _credit_type: string
          _cycle_key?: string
        }
        Returns: number
      }
      get_default_client_id: { Args: never; Returns: string }
      get_influencer_credit_balance: {
        Args: {
          _credit_type: string
          _cycle_key?: string
          _influencer_id: string
        }
        Returns: number
      }
      get_user_brand_id: { Args: { _user_id: string }; Returns: string }
      has_brand_access: {
        Args: { _brand_id: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_brand_client: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role:
        | "admin"
        | "brand_viewer"
        | "creator"
        | "advertiser"
        | "brand_client"
      brand_client_status: "active" | "past_due" | "suspended"
      brand_credit_type: "static_post" | "video" | "internal_asset" | "story"
      brand_subscription_status: "active" | "grace" | "suspended"
      campaign_status_type:
        | "Draft"
        | "Active"
        | "Completed"
        | "Paused"
        | "Generated"
        | "Running"
      character_category:
        | "mascot"
        | "alien"
        | "cartoon"
        | "educational"
        | "kids"
        | "fantasy"
        | "animal"
        | "sci-fi"
        | "brand_character"
        | "custom"
      character_profile_status: "draft" | "active" | "archived"
      content_objective_type:
        | "growth"
        | "engagement"
        | "relationship"
        | "authority"
        | "conversion"
      content_status_type:
        | "Draft"
        | "Approved"
        | "Scheduled"
        | "Published"
        | "Failed"
      content_type:
        | "FeedPost"
        | "Story"
        | "ReplySuggestion"
        | "Birthday"
        | "VideoShort"
      crm_activity_type:
        | "call"
        | "whatsapp"
        | "email"
        | "meeting"
        | "note"
        | "status_change"
      crm_lead_interest:
        | "influencer_virtual"
        | "gemeo_digital"
        | "campanha"
        | "b2b_marca"
      crm_lead_origin: "waitlist" | "manual" | "inbound" | "referral"
      crm_lead_stage:
        | "novo"
        | "contato_feito"
        | "qualificado"
        | "proposta_enviada"
        | "negociacao"
        | "aprovado"
        | "virou_cliente"
        | "perdido"
      crm_quote_status: "draft" | "sent" | "approved" | "rejected"
      event_type:
        | "PersonaGenerated"
        | "ContentGenerated"
        | "Scheduled"
        | "Published"
        | "ReplyPosted"
        | "Paused"
        | "Error"
        | "GenderResolved"
        | "ProfilePhotoGenerated"
        | "VisualBackfilled"
        | "LoginAttempt"
        | "TimezoneResolved"
        | "VisualPromptAdjusted"
        | "AutomationBlocked"
        | "StoryTextSanitized"
        | "IdentityPackGenerated"
        | "PublishQueued"
        | "PublishSuccess"
        | "PublishFailed"
        | "CredentialsCreated"
        | "CredentialsUpdated"
        | "CredentialsViewed"
      influencer_credit_type:
        | "static_post"
        | "story"
        | "video"
        | "internal_asset"
      influencer_owner_type: "platform" | "brand"
      influencer_status_type: "Active" | "Paused" | "Archived"
      influencer_type: "human" | "hybrid" | "character"
      intent_priority: "low" | "medium" | "high" | "urgent"
      intent_status:
        | "pending"
        | "approved"
        | "executing"
        | "executed"
        | "failed"
        | "cancelled"
        | "expired"
      intent_type:
        | "INTENT_REPLY_DM"
        | "INTENT_REPLY_COMMENT"
        | "INTENT_REPLY_STORY_MENTION"
        | "INTENT_THANK_FOLLOW"
        | "INTENT_THANK_ENGAGEMENT"
        | "INTENT_WELCOME_DM"
        | "INTENT_PUBLISH_FEED"
        | "INTENT_PUBLISH_STORY"
        | "INTENT_PUBLISH_REEL"
        | "INTENT_HIDE_COMMENT"
        | "INTENT_DELETE_COMMENT"
        | "INTENT_ESCALATE_TO_HUMAN"
      interaction_trigger_type:
        | "post_like"
        | "story_like"
        | "story_view"
        | "new_follow"
        | "unfollow"
        | "dm_received"
        | "comment_received"
        | "mention"
        | "story_reply"
        | "reel_like"
        | "reel_comment"
      niche_type:
        | "Food"
        | "Fitness"
        | "Parenthood"
        | "Fashion"
        | "Lifestyle"
        | "Beauty"
        | "Travel"
        | "Tech"
        | "Education"
        | "Business"
        | "Finance"
        | "Gaming"
        | "Humor"
        | "Wellness"
        | "Pets"
        | "Religion"
        | "DIY"
      posting_frequency_type: "Daily" | "5xWeek" | "3xWeek" | "Weekly"
      publish_pipeline_status:
        | "NotConnected"
        | "ReadyToSend"
        | "SentToPublisher"
        | "Published"
      risk_level_type: "Low" | "Medium" | "High"
      suggested_action_type:
        | "reply_dm"
        | "thank_like"
        | "follow_back"
        | "ignore"
        | "escalate"
        | "reply_comment"
        | "like_back"
        | "view_profile"
        | "send_welcome_dm"
        | "add_to_close_friends"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "admin",
        "brand_viewer",
        "creator",
        "advertiser",
        "brand_client",
      ],
      brand_client_status: ["active", "past_due", "suspended"],
      brand_credit_type: ["static_post", "video", "internal_asset", "story"],
      brand_subscription_status: ["active", "grace", "suspended"],
      campaign_status_type: [
        "Draft",
        "Active",
        "Completed",
        "Paused",
        "Generated",
        "Running",
      ],
      character_category: [
        "mascot",
        "alien",
        "cartoon",
        "educational",
        "kids",
        "fantasy",
        "animal",
        "sci-fi",
        "brand_character",
        "custom",
      ],
      character_profile_status: ["draft", "active", "archived"],
      content_objective_type: [
        "growth",
        "engagement",
        "relationship",
        "authority",
        "conversion",
      ],
      content_status_type: [
        "Draft",
        "Approved",
        "Scheduled",
        "Published",
        "Failed",
      ],
      content_type: [
        "FeedPost",
        "Story",
        "ReplySuggestion",
        "Birthday",
        "VideoShort",
      ],
      crm_activity_type: [
        "call",
        "whatsapp",
        "email",
        "meeting",
        "note",
        "status_change",
      ],
      crm_lead_interest: [
        "influencer_virtual",
        "gemeo_digital",
        "campanha",
        "b2b_marca",
      ],
      crm_lead_origin: ["waitlist", "manual", "inbound", "referral"],
      crm_lead_stage: [
        "novo",
        "contato_feito",
        "qualificado",
        "proposta_enviada",
        "negociacao",
        "aprovado",
        "virou_cliente",
        "perdido",
      ],
      crm_quote_status: ["draft", "sent", "approved", "rejected"],
      event_type: [
        "PersonaGenerated",
        "ContentGenerated",
        "Scheduled",
        "Published",
        "ReplyPosted",
        "Paused",
        "Error",
        "GenderResolved",
        "ProfilePhotoGenerated",
        "VisualBackfilled",
        "LoginAttempt",
        "TimezoneResolved",
        "VisualPromptAdjusted",
        "AutomationBlocked",
        "StoryTextSanitized",
        "IdentityPackGenerated",
        "PublishQueued",
        "PublishSuccess",
        "PublishFailed",
        "CredentialsCreated",
        "CredentialsUpdated",
        "CredentialsViewed",
      ],
      influencer_credit_type: [
        "static_post",
        "story",
        "video",
        "internal_asset",
      ],
      influencer_owner_type: ["platform", "brand"],
      influencer_status_type: ["Active", "Paused", "Archived"],
      influencer_type: ["human", "hybrid", "character"],
      intent_priority: ["low", "medium", "high", "urgent"],
      intent_status: [
        "pending",
        "approved",
        "executing",
        "executed",
        "failed",
        "cancelled",
        "expired",
      ],
      intent_type: [
        "INTENT_REPLY_DM",
        "INTENT_REPLY_COMMENT",
        "INTENT_REPLY_STORY_MENTION",
        "INTENT_THANK_FOLLOW",
        "INTENT_THANK_ENGAGEMENT",
        "INTENT_WELCOME_DM",
        "INTENT_PUBLISH_FEED",
        "INTENT_PUBLISH_STORY",
        "INTENT_PUBLISH_REEL",
        "INTENT_HIDE_COMMENT",
        "INTENT_DELETE_COMMENT",
        "INTENT_ESCALATE_TO_HUMAN",
      ],
      interaction_trigger_type: [
        "post_like",
        "story_like",
        "story_view",
        "new_follow",
        "unfollow",
        "dm_received",
        "comment_received",
        "mention",
        "story_reply",
        "reel_like",
        "reel_comment",
      ],
      niche_type: [
        "Food",
        "Fitness",
        "Parenthood",
        "Fashion",
        "Lifestyle",
        "Beauty",
        "Travel",
        "Tech",
        "Education",
        "Business",
        "Finance",
        "Gaming",
        "Humor",
        "Wellness",
        "Pets",
        "Religion",
        "DIY",
      ],
      posting_frequency_type: ["Daily", "5xWeek", "3xWeek", "Weekly"],
      publish_pipeline_status: [
        "NotConnected",
        "ReadyToSend",
        "SentToPublisher",
        "Published",
      ],
      risk_level_type: ["Low", "Medium", "High"],
      suggested_action_type: [
        "reply_dm",
        "thank_like",
        "follow_back",
        "ignore",
        "escalate",
        "reply_comment",
        "like_back",
        "view_profile",
        "send_welcome_dm",
        "add_to_close_friends",
      ],
    },
  },
} as const
