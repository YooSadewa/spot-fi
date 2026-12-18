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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      place_confirmations: {
        Row: {
          created_at: string
          cycle_started_at: string
          id: string
          note: string | null
          observed_outlet_level:
            | Database["public"]["Enums"]["outlet_level"]
            | null
          observed_wifi_quality:
            | Database["public"]["Enums"]["wifi_quality"]
            | null
          observed_wifi_speed_mbps: number | null
          place_id: string
          review_status: Database["public"]["Enums"]["confirmation_review_status"]
          reviewed_at: string | null
          reviewed_by: string | null
          updated_at: string
          user_id: string
          vote: Database["public"]["Enums"]["confirm_vote"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cycle_started_at?: string
          id?: string
          note?: string | null
          observed_outlet_level?:
            | Database["public"]["Enums"]["outlet_level"]
            | null
          observed_wifi_quality?:
            | Database["public"]["Enums"]["wifi_quality"]
            | null
          observed_wifi_speed_mbps?: number | null
          place_id: string
          review_status?: Database["public"]["Enums"]["confirmation_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          updated_at?: string
          user_id: string
          vote: Database["public"]["Enums"]["confirm_vote"]
        }
        Update: {
          created_at?: string
          cycle_started_at?: string
          id?: string
          note?: string | null
          observed_outlet_level?:
            | Database["public"]["Enums"]["outlet_level"]
            | null
          observed_wifi_quality?:
            | Database["public"]["Enums"]["wifi_quality"]
            | null
          observed_wifi_speed_mbps?: number | null
          place_id?: string
          review_status?: Database["public"]["Enums"]["confirmation_review_status"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          updated_at?: string
          user_id?: string
          vote?: Database["public"]["Enums"]["confirm_vote"]
        }
        Relationships: [
          {
            foreignKeyName: "place_confirmations_place_id_fkey"
            columns: ["place_id"]
            isOneToOne: false
            referencedRelation: "places"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "place_confirmations_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "place_confirmations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      place_reports: {
        Row: {
          created_at: string
          detail: string | null
          id: string
          place_id: string
          reason: Database["public"]["Enums"]["report_reason"]
          reporter_id: string
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["report_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string | null
          id?: string
          place_id: string
          reason: Database["public"]["Enums"]["report_reason"]
          reporter_id: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
        }
        Update: {
          created_at?: string
          detail?: string | null
          id?: string
          place_id?: string
          reason?: Database["public"]["Enums"]["report_reason"]
          reporter_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
        }
        Relationships: [
          {
            foreignKeyName: "place_reports_place_id_fkey"
            columns: ["place_id"]
            isOneToOne: false
            referencedRelation: "places"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "place_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "place_reports_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      places: {
        Row: {
          address: string | null
          category: Database["public"]["Enums"]["place_category"]
          city: string | null
          created_at: string
          created_by: string | null
          id: string
          last_verified_at: string | null
          location: unknown
          name: string
          notes: string | null
          opening_hours: string | null
          outlet_level: Database["public"]["Enums"]["outlet_level"]
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["place_status"]
          updated_at: string
          wifi_quality: Database["public"]["Enums"]["wifi_quality"]
          wifi_speed_mbps: number | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          category?: Database["public"]["Enums"]["place_category"]
          city?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          last_verified_at?: string | null
          location: unknown
          name: string
          notes?: string | null
          opening_hours?: string | null
          outlet_level: Database["public"]["Enums"]["outlet_level"]
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["place_status"]
          updated_at?: string
          wifi_quality: Database["public"]["Enums"]["wifi_quality"]
          wifi_speed_mbps?: number | null
        }
        Update: {
          address?: string | null
          category?: Database["public"]["Enums"]["place_category"]
          city?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          last_verified_at?: string | null
          location?: unknown
          name?: string
          notes?: string | null
          opening_hours?: string | null
          outlet_level?: Database["public"]["Enums"]["outlet_level"]
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["place_status"]
          updated_at?: string
          wifi_quality?: Database["public"]["Enums"]["wifi_quality"]
          wifi_speed_mbps?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "places_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "places_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string
          id: string
          role: Database["public"]["Enums"]["user_role"]
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id: string
          role?: Database["public"]["Enums"]["user_role"]
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      find_similar_places: {
        Args: {
          p_lat: number
          p_lng: number
          p_name: string
          p_radius_m?: number
        }
        Returns: {
          distance_m: number
          id: string
          name: string
          name_similarity: number
          status: Database["public"]["Enums"]["place_status"]
        }[]
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      places_in_bbox: {
        Args: {
          max_lat: number
          max_lng: number
          max_rows?: number
          min_lat: number
          min_lng: number
          only_outlet?: boolean
          only_wifi?: boolean
        }
        Returns: {
          category: Database["public"]["Enums"]["place_category"]
          id: string
          last_verified_at: string
          lat: number
          lng: number
          name: string
          outlet_level: Database["public"]["Enums"]["outlet_level"]
          wifi_quality: Database["public"]["Enums"]["wifi_quality"]
        }[]
      }
      search_places: {
        Args: {
          p_lat?: number
          p_limit?: number
          p_lng?: number
          p_query: string
        }
        Returns: {
          address: string
          category: Database["public"]["Enums"]["place_category"]
          city: string
          distance_m: number
          id: string
          lat: number
          lng: number
          name: string
        }[]
      }
    }
    Enums: {
      confirm_vote: "still_correct" | "changed"
      confirmation_review_status: "pending" | "applied" | "rejected"
      outlet_level: "none" | "few" | "enough" | "many"
      place_category:
        | "cafe"
        | "library"
        | "coworking"
        | "campus"
        | "restaurant"
        | "other"
      place_status: "pending" | "approved" | "rejected"
      report_reason: "wrong_info" | "closed" | "duplicate" | "spam" | "other"
      report_status: "open" | "resolved" | "dismissed"
      user_role: "user" | "admin"
      wifi_quality: "none" | "slow" | "ok" | "fast"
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
    Enums: {
      confirm_vote: ["still_correct", "changed"],
      confirmation_review_status: ["pending", "applied", "rejected"],
      outlet_level: ["none", "few", "enough", "many"],
      place_category: [
        "cafe",
        "library",
        "coworking",
        "campus",
        "restaurant",
        "other",
      ],
      place_status: ["pending", "approved", "rejected"],
      report_reason: ["wrong_info", "closed", "duplicate", "spam", "other"],
      report_status: ["open", "resolved", "dismissed"],
      user_role: ["user", "admin"],
      wifi_quality: ["none", "slow", "ok", "fast"],
    },
  },
} as const
