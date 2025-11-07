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
      auth_attempts: {
        Row: {
          attempt_type: string
          created_at: string
          email_hash: string
          fraud_telemetry: Json | null
          id: string
          success: boolean
        }
        Insert: {
          attempt_type: string
          created_at?: string
          email_hash: string
          fraud_telemetry?: Json | null
          id?: string
          success: boolean
        }
        Update: {
          attempt_type?: string
          created_at?: string
          email_hash?: string
          fraud_telemetry?: Json | null
          id?: string
          success?: boolean
        }
        Relationships: []
      }
      focus_metrics: {
        Row: {
          focus_duration_ms: number
          from_field: string
          id: string
          page: string
          session_id: string
          timestamp: string
          to_field: string
          user_id: string
        }
        Insert: {
          focus_duration_ms: number
          from_field: string
          id?: string
          page: string
          session_id: string
          timestamp?: string
          to_field: string
          user_id: string
        }
        Update: {
          focus_duration_ms?: number
          from_field?: string
          id?: string
          page?: string
          session_id?: string
          timestamp?: string
          to_field?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "focus_metrics_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_items: {
        Row: {
          created_at: string
          crossed_out: boolean
          encrypted_data: string
          encrypted_location: string | null
          encryption_iv: string
          expiry_date: string | null
          has_expiration: boolean | null
          id: string
          location_iv: string | null
          location_password_iv: string | null
          obtained: boolean
          password_iv: string | null
          stock_level: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          crossed_out?: boolean
          encrypted_data: string
          encrypted_location?: string | null
          encryption_iv: string
          expiry_date?: string | null
          has_expiration?: boolean | null
          id?: string
          location_iv?: string | null
          location_password_iv?: string | null
          obtained?: boolean
          password_iv?: string | null
          stock_level?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          crossed_out?: boolean
          encrypted_data?: string
          encrypted_location?: string | null
          encryption_iv?: string
          expiry_date?: string | null
          has_expiration?: boolean | null
          id?: string
          location_iv?: string | null
          location_password_iv?: string | null
          obtained?: boolean
          password_iv?: string | null
          stock_level?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email_hash: string
          id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email_hash: string
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email_hash?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      item_category:
        | "Produce"
        | "Meat"
        | "Canned/Jarred"
        | "Pasta/Sauce"
        | "International"
        | "Dry Goods"
        | "Snacks"
        | "Frozen"
        | "Dairy/Eggs"
        | "Bakery"
        | "Cleaning"
        | "Other"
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
      item_category: [
        "Produce",
        "Meat",
        "Canned/Jarred",
        "Pasta/Sauce",
        "International",
        "Dry Goods",
        "Snacks",
        "Frozen",
        "Dairy/Eggs",
        "Bakery",
        "Cleaning",
        "Other",
      ],
    },
  },
} as const
