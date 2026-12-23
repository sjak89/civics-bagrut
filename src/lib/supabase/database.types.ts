export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      concepts: {
        Row: {
          chapter_id: string;
          created_at: string;
          definition: string;
          id: string;
          lesson_id: string | null;
          owner_id: string | null;
          term: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          chapter_id: string;
          created_at?: string;
          definition: string;
          id: string;
          lesson_id?: string | null;
          owner_id?: string | null;
          term: string;
          updated_at?: string;
        };
        Update: {
          chapter_id?: string;
          created_at?: string;
          definition?: string;
          id?: string;
          lesson_id?: string | null;
          owner_id?: string | null;
          term?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "concepts_chapter_id_fkey";
            columns: ["chapter_id"];
            isOneToOne: false;
            referencedRelation: "curriculum_chapters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "concepts_lesson_id_fkey";
            columns: ["lesson_id"];
            isOneToOne: false;
            referencedRelation: "lessons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "concepts_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      curriculum_chapters: {
        Row: {
          created_at: string;
          description: string;
          icon: string;
          id: string;
          is_published: boolean;
          owner_id: string | null;
          position: number;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string;
          icon?: string;
          id: string;
          is_published?: boolean;
          owner_id?: string | null;
          position: number;
          title: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          description?: string;
          icon?: string;
          id?: string;
          is_published?: boolean;
          owner_id?: string | null;
          position?: number;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "curriculum_chapters_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      document_processing_jobs: {
        Row: {
          attempts: number;
          created_at: string;
          document_id: string;
          finished_at: string | null;
          id: string;
          last_error: string | null;
          started_at: string | null;
          status: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          created_at?: string;
          document_id: string;
          finished_at?: string | null;
          id?: string;
          last_error?: string | null;
          started_at?: string | null;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          attempts?: number;
          created_at?: string;
          document_id?: string;
          finished_at?: string | null;
          id?: string;
          last_error?: string | null;
          started_at?: string | null;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "document_processing_jobs_document_fkey";
            columns: ["document_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uploaded_documents";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "document_processing_jobs_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      examination_answers: {
        Row: {
          created_at: string;
          duration_seconds: number | null;
          evaluation: Json | null;
          examination_id: string;
          id: string;
          question_id: string;
          score: number | null;
          transcript: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          duration_seconds?: number | null;
          evaluation?: Json | null;
          examination_id: string;
          id?: string;
          question_id: string;
          score?: number | null;
          transcript: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          duration_seconds?: number | null;
          evaluation?: Json | null;
          examination_id?: string;
          id?: string;
          question_id?: string;
          score?: number | null;
          transcript?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "examination_answers_question_fkey";
            columns: ["question_id", "examination_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "examination_questions";
            referencedColumns: ["id", "examination_id", "user_id"];
          },
          {
            foreignKeyName: "examination_answers_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      examination_questions: {
        Row: {
          chapter_id: string | null;
          created_at: string;
          examination_id: string;
          id: string;
          parent_question_id: string | null;
          position: number;
          prompt: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          chapter_id?: string | null;
          created_at?: string;
          examination_id: string;
          id?: string;
          parent_question_id?: string | null;
          position: number;
          prompt: string;
          user_id: string;
        };
        Update: {
          chapter_id?: string | null;
          created_at?: string;
          examination_id?: string;
          id?: string;
          parent_question_id?: string | null;
          position?: number;
          prompt?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "examination_questions_chapter_id_fkey";
            columns: ["chapter_id"];
            isOneToOne: false;
            referencedRelation: "curriculum_chapters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "examination_questions_exam_fkey";
            columns: ["examination_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "oral_examinations";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "examination_questions_parent_question_id_fkey";
            columns: ["parent_question_id"];
            isOneToOne: false;
            referencedRelation: "examination_questions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "examination_questions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      examination_reports: {
        Row: {
          category_scores: NonNullable<Json>;
          created_at: string;
          examination_id: string;
          id: string;
          overall_score: number;
          recommendations: string[];
          strengths: string[];
          summary: string;
          updated_at: string;
          user_id: string;
          weaknesses: string[];
        };
        ComputedFields: never;
        Insert: {
          category_scores?: NonNullable<Json>;
          created_at?: string;
          examination_id: string;
          id?: string;
          overall_score: number;
          recommendations?: string[];
          strengths?: string[];
          summary?: string;
          updated_at?: string;
          user_id: string;
          weaknesses?: string[];
        };
        Update: {
          category_scores?: NonNullable<Json>;
          created_at?: string;
          examination_id?: string;
          id?: string;
          overall_score?: number;
          recommendations?: string[];
          strengths?: string[];
          summary?: string;
          updated_at?: string;
          user_id?: string;
          weaknesses?: string[];
        };
        Relationships: [
          {
            foreignKeyName: "examination_reports_exam_fkey";
            columns: ["examination_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "oral_examinations";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "examination_reports_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      flashcards: {
        Row: {
          back: string;
          chapter_id: string;
          concept_id: string | null;
          created_at: string;
          front: string;
          id: string;
          is_published: boolean;
          owner_id: string | null;
          topic: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          back: string;
          chapter_id: string;
          concept_id?: string | null;
          created_at?: string;
          front: string;
          id: string;
          is_published?: boolean;
          owner_id?: string | null;
          topic: string;
          updated_at?: string;
        };
        Update: {
          back?: string;
          chapter_id?: string;
          concept_id?: string | null;
          created_at?: string;
          front?: string;
          id?: string;
          is_published?: boolean;
          owner_id?: string | null;
          topic?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "flashcards_chapter_id_fkey";
            columns: ["chapter_id"];
            isOneToOne: false;
            referencedRelation: "curriculum_chapters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "flashcards_concept_id_fkey";
            columns: ["concept_id"];
            isOneToOne: false;
            referencedRelation: "concepts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "flashcards_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      learning_progress: {
        Row: {
          completed_at: string | null;
          created_at: string;
          last_position: number;
          lesson_id: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          created_at?: string;
          last_position?: number;
          lesson_id: string;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          completed_at?: string | null;
          created_at?: string;
          last_position?: number;
          lesson_id?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "learning_progress_lesson_id_fkey";
            columns: ["lesson_id"];
            isOneToOne: false;
            referencedRelation: "lessons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "learning_progress_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      lessons: {
        Row: {
          chapter_id: string;
          content: Json | null;
          created_at: string;
          estimated_minutes: number;
          id: string;
          is_published: boolean;
          owner_id: string | null;
          position: number;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          chapter_id: string;
          content?: Json | null;
          created_at?: string;
          estimated_minutes: number;
          id: string;
          is_published?: boolean;
          owner_id?: string | null;
          position: number;
          title: string;
          updated_at?: string;
        };
        Update: {
          chapter_id?: string;
          content?: Json | null;
          created_at?: string;
          estimated_minutes?: number;
          id?: string;
          is_published?: boolean;
          owner_id?: string | null;
          position?: number;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lessons_chapter_id_fkey";
            columns: ["chapter_id"];
            isOneToOne: false;
            referencedRelation: "curriculum_chapters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lessons_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      oral_examinations: {
        Row: {
          created_at: string;
          duration_minutes: number;
          ended_at: string | null;
          id: string;
          started_at: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          duration_minutes: number;
          ended_at?: string | null;
          id?: string;
          started_at?: string;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          duration_minutes?: number;
          ended_at?: string | null;
          id?: string;
          started_at?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "oral_examinations_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      practice_questions: {
        Row: {
          chapter_id: string;
          concept_id: string | null;
          correct_index: number | null;
          created_at: string;
          criteria: string[] | null;
          difficulty: number;
          explanation: string | null;
          id: string;
          is_published: boolean;
          model_answer: string | null;
          options: string[] | null;
          owner_id: string | null;
          prompt: string;
          question_type: string;
          topic: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          chapter_id: string;
          concept_id?: string | null;
          correct_index?: number | null;
          created_at?: string;
          criteria?: string[] | null;
          difficulty?: number;
          explanation?: string | null;
          id: string;
          is_published?: boolean;
          model_answer?: string | null;
          options?: string[] | null;
          owner_id?: string | null;
          prompt: string;
          question_type: string;
          topic: string;
          updated_at?: string;
        };
        Update: {
          chapter_id?: string;
          concept_id?: string | null;
          correct_index?: number | null;
          created_at?: string;
          criteria?: string[] | null;
          difficulty?: number;
          explanation?: string | null;
          id?: string;
          is_published?: boolean;
          model_answer?: string | null;
          options?: string[] | null;
          owner_id?: string | null;
          prompt?: string;
          question_type?: string;
          topic?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "practice_questions_chapter_id_fkey";
            columns: ["chapter_id"];
            isOneToOne: false;
            referencedRelation: "curriculum_chapters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "practice_questions_concept_id_fkey";
            columns: ["concept_id"];
            isOneToOne: false;
            referencedRelation: "concepts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "practice_questions_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      practice_sessions: {
        Row: {
          answered_items: number;
          completed_at: string | null;
          correct_items: number;
          created_at: string;
          id: string;
          mode: string;
          status: string;
          total_items: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          answered_items?: number;
          completed_at?: string | null;
          correct_items?: number;
          created_at?: string;
          id?: string;
          mode: string;
          status?: string;
          total_items: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          answered_items?: number;
          completed_at?: string | null;
          correct_items?: number;
          created_at?: string;
          id?: string;
          mode?: string;
          status?: string;
          total_items?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "practice_sessions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          daily_goal_minutes: number;
          display_name: string;
          exam_date: string | null;
          reduce_motion: boolean;
          text_size: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          daily_goal_minutes?: number;
          display_name?: string;
          exam_date?: string | null;
          reduce_motion?: boolean;
          text_size?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          daily_goal_minutes?: number;
          display_name?: string;
          exam_date?: string | null;
          reduce_motion?: boolean;
          text_size?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      student_answers: {
        Row: {
          answer_text: string | null;
          created_at: string;
          flashcard_id: string | null;
          id: string;
          is_correct: boolean;
          known: boolean | null;
          met_criteria: number[] | null;
          position: number;
          question_id: string | null;
          score: number;
          selected_index: number | null;
          session_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          answer_text?: string | null;
          created_at?: string;
          flashcard_id?: string | null;
          id?: string;
          is_correct?: boolean;
          known?: boolean | null;
          met_criteria?: number[] | null;
          position: number;
          question_id?: string | null;
          score?: number;
          selected_index?: number | null;
          session_id: string;
          user_id: string;
        };
        Update: {
          answer_text?: string | null;
          created_at?: string;
          flashcard_id?: string | null;
          id?: string;
          is_correct?: boolean;
          known?: boolean | null;
          met_criteria?: number[] | null;
          position?: number;
          question_id?: string | null;
          score?: number;
          selected_index?: number | null;
          session_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "student_answers_flashcard_id_fkey";
            columns: ["flashcard_id"];
            isOneToOne: false;
            referencedRelation: "flashcards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "student_answers_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "practice_questions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "student_answers_session_fkey";
            columns: ["session_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "practice_sessions";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "student_answers_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      study_statistics: {
        Row: {
          answers_correct: number;
          answers_total: number;
          created_at: string;
          last_heartbeat_at: string | null;
          lessons_completed: number;
          study_date: string;
          study_seconds: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          answers_correct?: number;
          answers_total?: number;
          created_at?: string;
          last_heartbeat_at?: string | null;
          lessons_completed?: number;
          study_date: string;
          study_seconds?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          answers_correct?: number;
          answers_total?: number;
          created_at?: string;
          last_heartbeat_at?: string | null;
          lessons_completed?: number;
          study_date?: string;
          study_seconds?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "study_statistics_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      uploaded_documents: {
        Row: {
          created_at: string;
          file_name: string;
          id: string;
          mime_type: string;
          size_bytes: number;
          status: string;
          storage_path: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          file_name: string;
          id?: string;
          mime_type: string;
          size_bytes: number;
          status?: string;
          storage_path: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          file_name?: string;
          id?: string;
          mime_type?: string;
          size_bytes?: number;
          status?: string;
          storage_path?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "uploaded_documents_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      users: {
        Row: {
          created_at: string;
          email: string | null;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email?: string | null;
          id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      chapter_mastery: {
        Row: {
          answers: number;
          chapter_id: string;
          mastery: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "practice_questions_chapter_id_fkey";
            columns: ["chapter_id"];
            isOneToOne: false;
            referencedRelation: "curriculum_chapters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "student_answers_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      weekly_grades: {
        Row: {
          answers: number;
          grade: number | null;
          user_id: string;
          week_start: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "student_answers_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      record_study_time: { Args: { p_seconds: number }; Returns: undefined };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
