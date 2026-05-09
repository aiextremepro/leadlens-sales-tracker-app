export type LeadStatus = "new" | "contacted" | "qualified" | "won" | "lost";

export type LeadPriority = "low" | "medium" | "high";

export type Lead = {
  id: string;
  company_name: string;
  contact_name: string;
  email: string | null;
  phone: string | null;
  status: LeadStatus;
  priority: LeadPriority;
  source: string | null;
  expected_value: number;
  last_contacted_at: string | null;
  next_follow_up_date: string | null;
  created_at: string;
  updated_at: string;
};

export type LeadNote = {
  id: string;
  lead_id: string;
  note_text: string;
  note_type: string;
  created_at: string;
};

export type LeadActivity = {
  id: string;
  lead_id: string;
  activity_type: string;
  activity_meta: Record<string, unknown>;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      leads: {
        Row: Lead;
        Insert: {
          id?: string;
          company_name: string;
          contact_name: string;
          email?: string | null;
          phone?: string | null;
          status?: LeadStatus;
          priority?: LeadPriority;
          source?: string | null;
          expected_value?: number;
          last_contacted_at?: string | null;
          next_follow_up_date?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          company_name?: string;
          contact_name?: string;
          email?: string | null;
          phone?: string | null;
          status?: LeadStatus;
          priority?: LeadPriority;
          source?: string | null;
          expected_value?: number;
          last_contacted_at?: string | null;
          next_follow_up_date?: string | null;
          updated_at?: string;
        };
      };
      lead_notes: {
        Row: LeadNote;
        Insert: {
          id?: string;
          lead_id: string;
          note_text: string;
          note_type?: string;
          created_at?: string;
        };
        Update: {
          note_text?: string;
          note_type?: string;
        };
      };
      lead_activities: {
        Row: LeadActivity;
        Insert: {
          id?: string;
          lead_id: string;
          activity_type: string;
          activity_meta?: Record<string, unknown>;
          created_at?: string;
        };
        Update: {
          activity_type?: string;
          activity_meta?: Record<string, unknown>;
        };
      };
    };
    Views: {
      stale_leads: {
        Row: Lead;
      };
      pipeline_summary_by_status: {
        Row: {
          status: LeadStatus;
          lead_count: number;
          total_expected_value: number;
        };
      };
    };
  };
};
