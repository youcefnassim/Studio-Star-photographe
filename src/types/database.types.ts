import type {
  AlbumStatus,
  BookingStatus,
  ClientUserRelationship,
  EventStatus,
  InvitationStatus,
  MediaProcessingStatus,
  MediaType,
  NotificationType,
  PaymentMethod,
  PaymentStatus,
  StudioRole,
} from './domain.types';

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

/**
 * Schéma typé synchronisé 1:1 avec les migrations SQL PostgreSQL (Phase 4).
 */
export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string;
          phone: string | null;
          avatar_key: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name: string;
          phone?: string | null;
          avatar_key?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          full_name?: string;
          phone?: string | null;
          avatar_key?: string | null;
          is_active?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      studio_members: {
        Row: {
          id: string;
          profile_id: string;
          role: StudioRole;
          specialty: string | null;
          permissions: string[] | null;
          is_active: boolean;
          invited_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          profile_id: string;
          role: StudioRole;
          specialty?: string | null;
          permissions?: string[] | null;
          is_active?: boolean;
          invited_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          role?: StudioRole;
          specialty?: string | null;
          permissions?: string[] | null;
          is_active?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      team_invitations: {
        Row: {
          id: string;
          email: string;
          role: StudioRole;
          permissions: string[] | null;
          token_hash: string;
          status: InvitationStatus;
          invited_by: string;
          expires_at: string;
          accepted_at: string | null;
          accepted_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          email: string;
          role: StudioRole;
          permissions?: string[] | null;
          token_hash: string;
          status?: InvitationStatus;
          invited_by: string;
          expires_at: string;
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
        };
        Update: {
          status?: InvitationStatus;
          accepted_at?: string | null;
          accepted_by?: string | null;
        };
        Relationships: [];
      };
      clients: {
        Row: {
          id: string;
          couple_title: string;
          primary_contact_name: string;
          partner_name: string | null;
          email: string;
          phone: string | null;
          city: string | null;
          is_archived: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          couple_title: string;
          primary_contact_name: string;
          partner_name?: string | null;
          email: string;
          phone?: string | null;
          city?: string | null;
          is_archived?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          couple_title?: string;
          primary_contact_name?: string;
          partner_name?: string | null;
          email?: string;
          phone?: string | null;
          city?: string | null;
          is_archived?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      client_internal_notes: {
        Row: {
          client_id: string;
          notes: string;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          client_id: string;
          notes?: string;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          notes?: string;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      client_users: {
        Row: {
          id: string;
          client_id: string;
          profile_id: string;
          relationship: ClientUserRelationship;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          client_id: string;
          profile_id: string;
          relationship?: ClientUserRelationship;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          relationship?: ClientUserRelationship;
          is_active?: boolean;
        };
        Relationships: [];
      };
      client_invitations: {
        Row: {
          id: string;
          client_id: string;
          email: string;
          relationship: ClientUserRelationship;
          token_hash: string;
          status: InvitationStatus;
          invited_by: string;
          expires_at: string;
          accepted_at: string | null;
          accepted_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          client_id: string;
          email: string;
          relationship?: ClientUserRelationship;
          token_hash: string;
          status?: InvitationStatus;
          invited_by: string;
          expires_at: string;
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
        };
        Update: {
          status?: InvitationStatus;
          accepted_at?: string | null;
          accepted_by?: string | null;
        };
        Relationships: [];
      };
      packages: {
        Row: {
          id: string;
          slug: string;
          name: string;
          description: string;
          indicative_price: number;
          duration_hours: number;
          estimated_photos: number;
          includes_video: boolean;
          features: string[];
          is_active: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name: string;
          description: string;
          indicative_price: number;
          duration_hours: number;
          estimated_photos?: number;
          includes_video?: boolean;
          features?: string[];
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          slug?: string;
          name?: string;
          description?: string;
          indicative_price?: number;
          duration_hours?: number;
          estimated_photos?: number;
          includes_video?: boolean;
          features?: string[];
          is_active?: boolean;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      bookings: {
        Row: {
          id: string;
          client_id: string | null;
          package_id: string | null;
          full_name: string;
          partner_name: string | null;
          email: string;
          phone: string;
          event_type: string;
          event_date: string;
          venue: string;
          requested_package_note: string | null;
          estimated_budget: number | null;
          message: string | null;
          status: BookingStatus;
          internal_notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          client_id?: string | null;
          package_id?: string | null;
          full_name: string;
          partner_name?: string | null;
          email: string;
          phone: string;
          event_type: string;
          event_date: string;
          venue: string;
          requested_package_note?: string | null;
          estimated_budget?: number | null;
          message?: string | null;
          status?: BookingStatus;
          internal_notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          client_id?: string | null;
          package_id?: string | null;
          status?: BookingStatus;
          internal_notes?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      events: {
        Row: {
          id: string;
          client_id: string;
          booking_id: string | null;
          package_id: string | null;
          title: string;
          event_type: string;
          event_date: string;
          start_time: string | null;
          venue: string;
          agreed_price: number;
          notes: string | null;
          status: EventStatus;
          is_archived: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          client_id: string;
          booking_id?: string | null;
          package_id?: string | null;
          title: string;
          event_type: string;
          event_date: string;
          start_time?: string | null;
          venue: string;
          agreed_price: number;
          notes?: string | null;
          status?: EventStatus;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          event_type?: string;
          event_date?: string;
          start_time?: string | null;
          venue?: string;
          agreed_price?: number;
          notes?: string | null;
          status?: EventStatus;
          is_archived?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      event_assignments: {
        Row: {
          id: string;
          event_id: string;
          member_id: string;
          assignment_role: string;
          assigned_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          member_id: string;
          assignment_role: string;
          assigned_by?: string | null;
          created_at?: string;
        };
        Update: {
          assignment_role?: string;
        };
        Relationships: [];
      };
      albums: {
        Row: {
          id: string;
          event_id: string;
          title: string;
          description: string | null;
          cover_media_id: string | null;
          status: AlbumStatus;
          allow_download: boolean;
          allow_zip_download: boolean;
          sort_order: number;
          published_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          title: string;
          description?: string | null;
          cover_media_id?: string | null;
          status?: AlbumStatus;
          allow_download?: boolean;
          allow_zip_download?: boolean;
          sort_order?: number;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          description?: string | null;
          cover_media_id?: string | null;
          status?: AlbumStatus;
          allow_download?: boolean;
          allow_zip_download?: boolean;
          sort_order?: number;
          published_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      media: {
        Row: {
          id: string;
          album_id: string;
          event_id: string;
          media_type: MediaType;
          original_filename: string;
          mime_type: string;
          file_size: number;
          width: number | null;
          height: number | null;
          duration_seconds: number | null;
          storage_provider: string;
          storage_key_original: string;
          storage_key_preview: string | null;
          storage_key_thumbnail: string | null;
          processing_status: MediaProcessingStatus;
          sort_order: number;
          uploaded_by: string;
          is_archived: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          album_id: string;
          event_id: string;
          media_type: MediaType;
          original_filename: string;
          mime_type: string;
          file_size: number;
          width?: number | null;
          height?: number | null;
          duration_seconds?: number | null;
          storage_provider?: string;
          storage_key_original: string;
          storage_key_preview?: string | null;
          storage_key_thumbnail?: string | null;
          processing_status?: MediaProcessingStatus;
          sort_order?: number;
          uploaded_by: string;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          storage_key_preview?: string | null;
          storage_key_thumbnail?: string | null;
          processing_status?: MediaProcessingStatus;
          sort_order?: number;
          is_archived?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      favorites: {
        Row: {
          id: string;
          profile_id: string;
          album_id: string;
          media_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          profile_id: string;
          album_id: string;
          media_id: string;
          created_at?: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      payments: {
        Row: {
          id: string;
          client_id: string;
          event_id: string;
          amount: number;
          payment_date: string;
          method: PaymentMethod;
          reference: string | null;
          status: PaymentStatus;
          internal_notes: string | null;
          recorded_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          client_id: string;
          event_id: string;
          amount: number;
          payment_date?: string;
          method: PaymentMethod;
          reference?: string | null;
          status?: PaymentStatus;
          internal_notes?: string | null;
          recorded_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          status?: PaymentStatus;
          reference?: string | null;
          internal_notes?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          recipient_id: string;
          type: NotificationType;
          title: string;
          body: string;
          action_url: string | null;
          is_read: boolean;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          recipient_id: string;
          type: NotificationType;
          title: string;
          body: string;
          action_url?: string | null;
          is_read?: boolean;
          read_at?: string | null;
          created_at?: string;
        };
        Update: {
          is_read?: boolean;
          read_at?: string | null;
        };
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          metadata: Json | null;
          ip_address: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          metadata?: Json | null;
          ip_address?: string | null;
          created_at?: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      site_theme: {
        Row: {
          id: boolean;
          preset_key: string;
          obsidian_color: string;
          charcoal_color: string;
          champagne_color: string;
          ivory_color: string;
          beige_color: string;
          stone_gray_color: string;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          id?: boolean;
          preset_key?: string;
          obsidian_color?: string;
          charcoal_color?: string;
          champagne_color?: string;
          ivory_color?: string;
          beige_color?: string;
          stone_gray_color?: string;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: boolean;
          preset_key?: string;
          obsidian_color?: string;
          charcoal_color?: string;
          champagne_color?: string;
          ivory_color?: string;
          beige_color?: string;
          stone_gray_color?: string;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      shop_products: {
        Row: {
          id: string;
          name: string;
          category:
            | 'cameras'
            | 'lenses'
            | 'lighting'
            | 'tripods_gimbals'
            | 'audio'
            | 'storage_bags'
            | 'drones'
            | 'accessories';
          brand: string | null;
          sku: string | null;
          condition: 'new' | 'used' | 'refurbished';
          short_description: string | null;
          description: string | null;
          specs: string[];
          price: number;
          compare_at_price: number | null;
          stock_quantity: number;
          image_url: string | null;
          storage_path: string | null;
          is_featured: boolean;
          is_published: boolean;
          sort_order: number;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          category:
            | 'cameras'
            | 'lenses'
            | 'lighting'
            | 'tripods_gimbals'
            | 'audio'
            | 'storage_bags'
            | 'drones'
            | 'accessories';
          brand?: string | null;
          sku?: string | null;
          condition?: 'new' | 'used' | 'refurbished';
          short_description?: string | null;
          description?: string | null;
          specs?: string[];
          price: number;
          compare_at_price?: number | null;
          stock_quantity?: number;
          image_url?: string | null;
          storage_path?: string | null;
          is_featured?: boolean;
          is_published?: boolean;
          sort_order?: number;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          category?:
            | 'cameras'
            | 'lenses'
            | 'lighting'
            | 'tripods_gimbals'
            | 'audio'
            | 'storage_bags'
            | 'drones'
            | 'accessories';
          brand?: string | null;
          sku?: string | null;
          condition?: 'new' | 'used' | 'refurbished';
          short_description?: string | null;
          description?: string | null;
          specs?: string[];
          price?: number;
          compare_at_price?: number | null;
          stock_quantity?: number;
          image_url?: string | null;
          storage_path?: string | null;
          is_featured?: boolean;
          is_published?: boolean;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      shop_orders: {
        Row: {
          id: string;
          order_code: string;
          customer_name: string;
          customer_phone: string;
          customer_email: string | null;
          wilaya: string;
          commune: string;
          address: string | null;
          delivery_method: 'delivery' | 'pickup';
          notes: string | null;
          items: Json;
          total_amount: number;
          status:
            | 'pending'
            | 'confirmed'
            | 'preparing'
            | 'shipped'
            | 'delivered'
            | 'cancelled';
          admin_notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          order_code?: string;
          customer_name: string;
          customer_phone: string;
          customer_email?: string | null;
          wilaya: string;
          commune: string;
          address?: string | null;
          delivery_method?: 'delivery' | 'pickup';
          notes?: string | null;
          items: Json;
          total_amount: number;
          status?:
            | 'pending'
            | 'confirmed'
            | 'preparing'
            | 'shipped'
            | 'delivered'
            | 'cancelled';
          admin_notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          status?:
            | 'pending'
            | 'confirmed'
            | 'preparing'
            | 'shipped'
            | 'delivered'
            | 'cancelled';
          admin_notes?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      shop_public_config: {
        Row: {
          id: boolean;
          whatsapp_enabled: boolean;
          whatsapp_number: string | null;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          id?: boolean;
          whatsapp_enabled?: boolean;
          whatsapp_number?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          whatsapp_enabled?: boolean;
          whatsapp_number?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      studio_settings: {
        Row: {
          id: boolean;
          studio_name: string;
          contact_email: string;
          contact_phone: string;
          city: string;
          currency_code: string;
          signed_url_ttl_seconds: number;
          allow_client_zip_default: boolean;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          id?: boolean;
          studio_name?: string;
          contact_email?: string;
          contact_phone?: string;
          city?: string;
          currency_code?: string;
          signed_url_ttl_seconds?: number;
          allow_client_zip_default?: boolean;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          studio_name?: string;
          contact_email?: string;
          contact_phone?: string;
          city?: string;
          currency_code?: string;
          signed_url_ttl_seconds?: number;
          allow_client_zip_default?: boolean;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      testimonials: {
        Row: {
          id: string;
          author_name: string;
          event_label: string | null;
          rating: number;
          quote: string;
          is_approved: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          author_name: string;
          event_label?: string | null;
          rating: number;
          quote: string;
          is_approved?: boolean;
          created_at?: string;
        };
        Update: {
          author_name?: string;
          event_label?: string | null;
          rating?: number;
          quote?: string;
          is_approved?: boolean;
        };
        Relationships: [];
      };
      portfolio_items: {
        Row: {
          id: string;
          category: 'mariages' | 'engagement' | 'couple' | 'portraits' | 'evenements';
          title: string;
          location: string | null;
          image_url: string;
          storage_path: string | null;
          is_featured: boolean;
          is_published: boolean;
          sort_order: number;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          category: 'mariages' | 'engagement' | 'couple' | 'portraits' | 'evenements';
          title: string;
          location?: string | null;
          image_url: string;
          storage_path?: string | null;
          is_featured?: boolean;
          is_published?: boolean;
          sort_order?: number;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          category?: 'mariages' | 'engagement' | 'couple' | 'portraits' | 'evenements';
          title?: string;
          location?: string | null;
          image_url?: string;
          storage_path?: string | null;
          is_featured?: boolean;
          is_published?: boolean;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      site_media_slots: {
        Row: {
          slot_key:
            | 'hero_image'
            | 'home_studio_image'
            | 'about_image'
            | 'contact_location_image';
          image_url: string;
          storage_path: string | null;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          slot_key:
            | 'hero_image'
            | 'home_studio_image'
            | 'about_image'
            | 'contact_location_image';
          image_url: string;
          storage_path?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          image_url?: string;
          storage_path?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      album_selections: {
        Row: {
          id: string;
          album_id: string;
          client_id: string;
          submitted_by: string | null;
          media_ids: string[];
          client_note: string | null;
          status: 'submitted' | 'approved';
          submitted_at: string;
        };
        Insert: {
          id?: string;
          album_id: string;
          client_id: string;
          submitted_by?: string | null;
          media_ids: string[];
          client_note?: string | null;
          status?: 'submitted' | 'approved';
          submitted_at?: string;
        };
        Update: {
          media_ids?: string[];
          client_note?: string | null;
          status?: 'submitted' | 'approved';
          submitted_at?: string;
        };
        Relationships: [];
      };
      event_contracts: {
        Row: {
          id: string;
          event_id: string;
          client_id: string;
          contract_data: Record<string, unknown>;
          is_sent_to_client: boolean;
          client_signed_name: string | null;
          client_signed_at: string | null;
          client_signed_by: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          client_id: string;
          contract_data: Record<string, unknown>;
          is_sent_to_client?: boolean;
          client_signed_name?: string | null;
          client_signed_at?: string | null;
          client_signed_by?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          contract_data?: Record<string, unknown>;
          is_sent_to_client?: boolean;
          client_signed_name?: string | null;
          client_signed_at?: string | null;
          client_signed_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      convert_booking_to_event: {
        Args: {
          p_booking_id: string;
          p_agreed_price: number;
          p_event_title?: string | null;
          p_start_time?: string | null;
        };
        Returns: string;
      };
      get_my_client_payments: {
        Args: Record<PropertyKey, never>;
        Returns: Array<{
          id: string;
          client_id: string;
          event_id: string;
          amount: number;
          payment_date: string;
          method: PaymentMethod;
          reference: string | null;
          status: PaymentStatus;
          created_at: string;
        }>;
      };
      get_event_payment_summary: {
        Args: { p_event_id: string };
        Returns: Array<{
          event_id: string;
          agreed_price: number;
          total_paid: number;
          remaining_balance: number;
          overpaid_amount: number;
        }>;
      };
      get_admin_dashboard_kpis: {
        Args: { p_today?: string };
        Returns: Array<{
          bookings_count: number;
          pending_bookings_count: number;
          upcoming_events_count: number;
          completed_events_count: number;
          published_albums_count: number;
          expected_revenue: number;
          collected_revenue: number;
          remaining_balance: number;
          overpaid_amount: number;
          payment_progress_pct: number;
          unassigned_events_count: number;
          draft_albums_count: number;
          failed_media_count: number;
          pending_client_invitations_count: number;
          pending_team_invitations_count: number;
        }>;
      };
      reorder_album_media: {
        Args: { p_album_id: string; p_media_ids: string[] };
        Returns: undefined;
      };
      get_booked_event_dates: {
        Args: Record<PropertyKey, never>;
        Returns: Array<{ event_date: string }>;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
