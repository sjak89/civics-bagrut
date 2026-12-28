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
      ai_usage: {
        Row: {
          day: string;
          kind: string;
          user_id: string;
          uses: number;
        };
        ComputedFields: never;
        Insert: {
          day: string;
          kind: string;
          user_id: string;
          uses?: number;
        };
        Update: {
          day?: string;
          kind?: string;
          user_id?: string;
          uses?: number;
        };
        Relationships: [
          {
            foreignKeyName: "ai_usage_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      bagrut_questions: {
        Row: {
          chapter_id: string;
          created_at: string;
          criteria: NonNullable<Json>;
          difficulty: number;
          explanation: string;
          id: string;
          key_url: string;
          lesson_id: string;
          model_answer: string;
          passage: string | null;
          prompt: string;
          question_url: string;
          skill: string;
          source: string;
          topic: string;
        };
        ComputedFields: never;
        Insert: {
          chapter_id: string;
          created_at?: string;
          criteria: NonNullable<Json>;
          difficulty: number;
          explanation: string;
          id: string;
          key_url: string;
          lesson_id: string;
          model_answer: string;
          passage?: string | null;
          prompt: string;
          question_url?: string;
          skill: string;
          source: string;
          topic: string;
        };
        Update: {
          chapter_id?: string;
          created_at?: string;
          criteria?: NonNullable<Json>;
          difficulty?: number;
          explanation?: string;
          id?: string;
          key_url?: string;
          lesson_id?: string;
          model_answer?: string;
          passage?: string | null;
          prompt?: string;
          question_url?: string;
          skill?: string;
          source?: string;
          topic?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bagrut_questions_chapter_id_fkey";
            columns: ["chapter_id"];
            isOneToOne: false;
            referencedRelation: "curriculum_chapters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bagrut_questions_lesson_id_fkey";
            columns: ["lesson_id"];
            isOneToOne: false;
            referencedRelation: "lessons";
            referencedColumns: ["id"];
          },
        ];
      };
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
      document_facts: {
        Row: {
          chapter_id: string | null;
          concept_id: string | null;
          concept_name: string;
          created_at: string;
          document_id: string;
          id: string;
          important: boolean;
          kind: string;
          page: number;
          quote: string;
          section_id: string;
          statement: string;
          user_id: string;
          verified: boolean;
        };
        ComputedFields: never;
        Insert: {
          chapter_id?: string | null;
          concept_id?: string | null;
          concept_name: string;
          created_at?: string;
          document_id: string;
          id?: string;
          important?: boolean;
          kind: string;
          page: number;
          quote: string;
          section_id: string;
          statement: string;
          user_id: string;
          verified: boolean;
        };
        Update: {
          chapter_id?: string | null;
          concept_id?: string | null;
          concept_name?: string;
          created_at?: string;
          document_id?: string;
          id?: string;
          important?: boolean;
          kind?: string;
          page?: number;
          quote?: string;
          section_id?: string;
          statement?: string;
          user_id?: string;
          verified?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "document_facts_chapter_id_fkey";
            columns: ["chapter_id"];
            isOneToOne: false;
            referencedRelation: "curriculum_chapters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "document_facts_concept_id_user_id_fkey";
            columns: ["concept_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "knowledge_concepts";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "document_facts_document_id_user_id_fkey";
            columns: ["document_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uploaded_documents";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "document_facts_section_id_user_id_fkey";
            columns: ["section_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "document_sections";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      document_pages: {
        Row: {
          document_id: string;
          issue: string | null;
          label: string;
          method: string;
          number: number;
          text: string;
          user_id: string;
          vision: string;
          vision_done: boolean;
        };
        ComputedFields: never;
        Insert: {
          document_id: string;
          issue?: string | null;
          label: string;
          method: string;
          number: number;
          text: string;
          user_id: string;
          vision: string;
          vision_done?: boolean;
        };
        Update: {
          document_id?: string;
          issue?: string | null;
          label?: string;
          method?: string;
          number?: number;
          text?: string;
          user_id?: string;
          vision?: string;
          vision_done?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "document_pages_document_id_user_id_fkey";
            columns: ["document_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uploaded_documents";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      document_processing_jobs: {
        Row: {
          attempts: number;
          can_retry: boolean;
          created_at: string;
          document_id: string;
          finished_at: string | null;
          id: string;
          last_error: string | null;
          lease_id: string | null;
          lease_until: string | null;
          next_attempt_at: string;
          progress: number;
          started_at: string | null;
          status: string;
          step: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          can_retry?: boolean;
          created_at?: string;
          document_id: string;
          finished_at?: string | null;
          id?: string;
          last_error?: string | null;
          lease_id?: string | null;
          lease_until?: string | null;
          next_attempt_at?: string;
          progress?: number;
          started_at?: string | null;
          status?: string;
          step?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          attempts?: number;
          can_retry?: boolean;
          created_at?: string;
          document_id?: string;
          finished_at?: string | null;
          id?: string;
          last_error?: string | null;
          lease_id?: string | null;
          lease_until?: string | null;
          next_attempt_at?: string;
          progress?: number;
          started_at?: string | null;
          status?: string;
          step?: string;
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
      document_sections: {
        Row: {
          analyzed_at: string | null;
          document_id: string;
          id: string;
          page_end: number;
          page_start: number;
          position: number;
          text: string;
          title: string | null;
          unclear: NonNullable<Json>;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          analyzed_at?: string | null;
          document_id: string;
          id?: string;
          page_end: number;
          page_start: number;
          position: number;
          text: string;
          title?: string | null;
          unclear?: NonNullable<Json>;
          user_id: string;
        };
        Update: {
          analyzed_at?: string | null;
          document_id?: string;
          id?: string;
          page_end?: number;
          page_start?: number;
          position?: number;
          text?: string;
          title?: string | null;
          unclear?: NonNullable<Json>;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "document_sections_document_id_user_id_fkey";
            columns: ["document_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uploaded_documents";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      exam_document_styles: {
        Row: {
          created_at: string;
          document_id: string;
          style: Json | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          document_id: string;
          style?: Json | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          document_id?: string;
          style?: Json | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exam_document_styles_document_id_user_id_fkey";
            columns: ["document_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uploaded_documents";
            referencedColumns: ["id", "user_id"];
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
      examination_plans: {
        Row: {
          coverage: NonNullable<Json>;
          examination_id: string;
          questions: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          coverage?: NonNullable<Json>;
          examination_id: string;
          questions: NonNullable<Json>;
        };
        Update: {
          coverage?: NonNullable<Json>;
          examination_id?: string;
          questions?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "examination_plans_examination_id_fkey";
            columns: ["examination_id"];
            isOneToOne: true;
            referencedRelation: "oral_examinations";
            referencedColumns: ["id"];
          },
        ];
      };
      examination_questions: {
        Row: {
          chapter_id: string | null;
          created_at: string;
          difficulty: number;
          examination_id: string;
          follow_ups: number;
          helped: boolean;
          id: string;
          lesson_id: string | null;
          parent_question_id: string | null;
          plan_number: number | null;
          position: number;
          prompt: string;
          skill: string;
          source: string;
          topic: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          chapter_id?: string | null;
          created_at?: string;
          difficulty?: number;
          examination_id: string;
          follow_ups?: number;
          helped?: boolean;
          id?: string;
          lesson_id?: string | null;
          parent_question_id?: string | null;
          plan_number?: number | null;
          position: number;
          prompt: string;
          skill?: string;
          source?: string;
          topic?: string;
          user_id: string;
        };
        Update: {
          chapter_id?: string | null;
          created_at?: string;
          difficulty?: number;
          examination_id?: string;
          follow_ups?: number;
          helped?: boolean;
          id?: string;
          lesson_id?: string | null;
          parent_question_id?: string | null;
          plan_number?: number | null;
          position?: number;
          prompt?: string;
          skill?: string;
          source?: string;
          topic?: string;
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
            foreignKeyName: "examination_questions_lesson_id_fkey";
            columns: ["lesson_id"];
            isOneToOne: false;
            referencedRelation: "lessons";
            referencedColumns: ["id"];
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
          lesson_ids: string[];
          overall_score: number;
          practice: string[];
          question_count: number;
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
          lesson_ids?: string[];
          overall_score: number;
          practice?: string[];
          question_count?: number;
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
          lesson_ids?: string[];
          overall_score?: number;
          practice?: string[];
          question_count?: number;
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
      examination_turns: {
        Row: {
          at_seconds: number;
          created_at: string;
          examination_id: string;
          id: string;
          key: string;
          number: number;
          question_id: string;
          role: string;
          text: string;
          user_id: string;
          via: string;
        };
        ComputedFields: never;
        Insert: {
          at_seconds?: number;
          created_at?: string;
          examination_id: string;
          id?: string;
          key: string;
          number?: never;
          question_id: string;
          role: string;
          text: string;
          user_id: string;
          via: string;
        };
        Update: {
          at_seconds?: number;
          created_at?: string;
          examination_id?: string;
          id?: string;
          key?: string;
          number?: never;
          question_id?: string;
          role?: string;
          text?: string;
          user_id?: string;
          via?: string;
        };
        Relationships: [
          {
            foreignKeyName: "examination_turns_question_id_examination_id_user_id_fkey";
            columns: ["question_id", "examination_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "examination_questions";
            referencedColumns: ["id", "examination_id", "user_id"];
          },
        ];
      };
      flashcard_reviews: {
        Row: {
          due_at: string;
          ease: number;
          flashcard_id: string;
          interval_days: number;
          lapses: number;
          last_rating: string;
          reviewed_at: string;
          reviews: number;
          streak: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          due_at: string;
          ease?: number;
          flashcard_id: string;
          interval_days?: number;
          lapses?: number;
          last_rating: string;
          reviewed_at?: string;
          reviews?: number;
          streak?: number;
          user_id: string;
        };
        Update: {
          due_at?: string;
          ease?: number;
          flashcard_id?: string;
          interval_days?: number;
          lapses?: number;
          last_rating?: string;
          reviewed_at?: string;
          reviews?: number;
          streak?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "flashcard_reviews_flashcard_id_fkey";
            columns: ["flashcard_id"];
            isOneToOne: false;
            referencedRelation: "flashcards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "flashcard_reviews_user_id_fkey";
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
          fact_ids: string[];
          front: string;
          id: string;
          is_published: boolean;
          knowledge_concept_id: string | null;
          lesson_id: string | null;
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
          fact_ids?: string[];
          front: string;
          id: string;
          is_published?: boolean;
          knowledge_concept_id?: string | null;
          lesson_id?: string | null;
          owner_id?: string | null;
          topic: string;
          updated_at?: string;
        };
        Update: {
          back?: string;
          chapter_id?: string;
          concept_id?: string | null;
          created_at?: string;
          fact_ids?: string[];
          front?: string;
          id?: string;
          is_published?: boolean;
          knowledge_concept_id?: string | null;
          lesson_id?: string | null;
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
            foreignKeyName: "flashcards_knowledge_concept_id_fkey";
            columns: ["knowledge_concept_id"];
            isOneToOne: false;
            referencedRelation: "knowledge_concepts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "flashcards_lesson_id_fkey";
            columns: ["lesson_id"];
            isOneToOne: false;
            referencedRelation: "lessons";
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
      knowledge_concepts: {
        Row: {
          chapter_id: string | null;
          created_at: string;
          id: string;
          name: string;
          name_key: string;
          needs_merge: boolean;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          chapter_id?: string | null;
          created_at?: string;
          id?: string;
          name: string;
          name_key: string;
          needs_merge?: boolean;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          chapter_id?: string | null;
          created_at?: string;
          id?: string;
          name?: string;
          name_key?: string;
          needs_merge?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "knowledge_concepts_chapter_id_fkey";
            columns: ["chapter_id"];
            isOneToOne: false;
            referencedRelation: "curriculum_chapters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "knowledge_concepts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      knowledge_conflict_facts: {
        Row: {
          conflict_id: string;
          fact_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          conflict_id: string;
          fact_id: string;
          user_id: string;
        };
        Update: {
          conflict_id?: string;
          fact_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "knowledge_conflict_facts_conflict_id_user_id_fkey";
            columns: ["conflict_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "knowledge_conflicts";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "knowledge_conflict_facts_fact_id_user_id_fkey";
            columns: ["fact_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "document_facts";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      knowledge_conflicts: {
        Row: {
          concept_id: string;
          description: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          concept_id: string;
          description: string;
          id?: string;
          user_id: string;
        };
        Update: {
          concept_id?: string;
          description?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "knowledge_conflicts_concept_id_user_id_fkey";
            columns: ["concept_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "knowledge_concepts";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      knowledge_statement_facts: {
        Row: {
          fact_id: string;
          statement_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          fact_id: string;
          statement_id: string;
          user_id: string;
        };
        Update: {
          fact_id?: string;
          statement_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "knowledge_statement_facts_fact_id_user_id_fkey";
            columns: ["fact_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "document_facts";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "knowledge_statement_facts_statement_id_user_id_fkey";
            columns: ["statement_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "knowledge_statements";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      knowledge_statements: {
        Row: {
          concept_id: string;
          id: string;
          kind: string | null;
          origin: string;
          position: number;
          text: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          concept_id: string;
          id?: string;
          kind?: string | null;
          origin: string;
          position: number;
          text: string;
          user_id: string;
        };
        Update: {
          concept_id?: string;
          id?: string;
          kind?: string | null;
          origin?: string;
          position?: number;
          text?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "knowledge_statements_concept_id_user_id_fkey";
            columns: ["concept_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "knowledge_concepts";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      learning_progress: {
        Row: {
          check_score: number | null;
          completed_at: string | null;
          created_at: string;
          last_block: string | null;
          last_position: number;
          lesson_id: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          check_score?: number | null;
          completed_at?: string | null;
          created_at?: string;
          last_block?: string | null;
          last_position?: number;
          lesson_id: string;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          check_score?: number | null;
          completed_at?: string | null;
          created_at?: string;
          last_block?: string | null;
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
      lesson_checks: {
        Row: {
          created_at: string;
          id: string;
          lesson_id: string;
          score: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          lesson_id: string;
          score: number;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          lesson_id?: string;
          score?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lesson_checks_lesson_id_fkey";
            columns: ["lesson_id"];
            isOneToOne: false;
            referencedRelation: "lessons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lesson_checks_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      lesson_concepts: {
        Row: {
          concept_id: string;
          lesson_id: string;
          position: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          concept_id: string;
          lesson_id: string;
          position?: number;
          user_id: string;
        };
        Update: {
          concept_id?: string;
          lesson_id?: string;
          position?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lesson_concepts_concept_id_user_id_fkey";
            columns: ["concept_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "knowledge_concepts";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "lesson_concepts_lesson_id_fkey";
            columns: ["lesson_id"];
            isOneToOne: false;
            referencedRelation: "lessons";
            referencedColumns: ["id"];
          },
        ];
      };
      lesson_contents: {
        Row: {
          attempts: number;
          content: Json | null;
          created_at: string;
          draft: Json | null;
          is_starter: boolean;
          last_error: string | null;
          lease_id: string | null;
          lease_until: string | null;
          lesson_id: string;
          next_attempt_at: string;
          source_key: string | null;
          status: string;
          updated_at: string;
          user_id: string;
          written_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          content?: Json | null;
          created_at?: string;
          draft?: Json | null;
          is_starter?: boolean;
          last_error?: string | null;
          lease_id?: string | null;
          lease_until?: string | null;
          lesson_id: string;
          next_attempt_at?: string;
          source_key?: string | null;
          status?: string;
          updated_at?: string;
          user_id: string;
          written_at?: string | null;
        };
        Update: {
          attempts?: number;
          content?: Json | null;
          created_at?: string;
          draft?: Json | null;
          is_starter?: boolean;
          last_error?: string | null;
          lease_id?: string | null;
          lease_until?: string | null;
          lesson_id?: string;
          next_attempt_at?: string;
          source_key?: string | null;
          status?: string;
          updated_at?: string;
          user_id?: string;
          written_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "lesson_contents_lesson_id_fkey";
            columns: ["lesson_id"];
            isOneToOne: false;
            referencedRelation: "lessons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lesson_contents_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      lesson_films: {
        Row: {
          created_at: string;
          id: string;
          lesson_key: string;
          parts: NonNullable<Json>;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          lesson_key: string;
          parts: NonNullable<Json>;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          lesson_key?: string;
          parts?: NonNullable<Json>;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "lesson_films_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      lesson_marks: {
        Row: {
          block_id: string;
          created_at: string;
          id: string;
          kind: string;
          lesson_id: string;
          text: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          block_id: string;
          created_at?: string;
          id?: string;
          kind: string;
          lesson_id: string;
          text: string;
          user_id: string;
        };
        Update: {
          block_id?: string;
          created_at?: string;
          id?: string;
          kind?: string;
          lesson_id?: string;
          text?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lesson_marks_lesson_id_fkey";
            columns: ["lesson_id"];
            isOneToOne: false;
            referencedRelation: "lessons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lesson_marks_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      lesson_questions: {
        Row: {
          answer: string;
          block_id: string;
          created_at: string;
          fact_ids: string[];
          id: string;
          kind: string;
          lesson_id: string;
          question: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          answer: string;
          block_id: string;
          created_at?: string;
          fact_ids?: string[];
          id?: string;
          kind: string;
          lesson_id: string;
          question: string;
          user_id: string;
        };
        Update: {
          answer?: string;
          block_id?: string;
          created_at?: string;
          fact_ids?: string[];
          id?: string;
          kind?: string;
          lesson_id?: string;
          question?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lesson_questions_lesson_id_fkey";
            columns: ["lesson_id"];
            isOneToOne: false;
            referencedRelation: "lessons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lesson_questions_user_id_fkey";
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
      oral_exam_usage: {
        Row: {
          day: string;
          examinations: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          day: string;
          examinations?: number;
          user_id: string;
        };
        Update: {
          day?: string;
          examinations?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "oral_exam_usage_user_id_fkey";
            columns: ["user_id"];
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
          elapsed_seconds: number;
          ended_at: string | null;
          grading_attempts: number;
          grading_error: string | null;
          grading_until: string | null;
          id: string;
          is_finished: boolean;
          mode: string;
          started_at: string;
          status: string;
          step: number;
          updated_at: string;
          user_id: string;
          voice_connections: number;
          with_help: boolean;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          duration_minutes: number;
          elapsed_seconds?: number;
          ended_at?: string | null;
          grading_attempts?: number;
          grading_error?: string | null;
          grading_until?: string | null;
          id?: string;
          is_finished?: boolean;
          mode?: string;
          started_at?: string;
          status?: string;
          step?: number;
          updated_at?: string;
          user_id: string;
          voice_connections?: number;
          with_help?: boolean;
        };
        Update: {
          created_at?: string;
          duration_minutes?: number;
          elapsed_seconds?: number;
          ended_at?: string | null;
          grading_attempts?: number;
          grading_error?: string | null;
          grading_until?: string | null;
          id?: string;
          is_finished?: boolean;
          mode?: string;
          started_at?: string;
          status?: string;
          step?: number;
          updated_at?: string;
          user_id?: string;
          voice_connections?: number;
          with_help?: boolean;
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
          answers: string[] | null;
          chapter_id: string;
          concept_id: string | null;
          correct_index: number | null;
          created_at: string;
          difficulty: number;
          explanation: string | null;
          fact_ids: string[];
          id: string;
          is_published: boolean;
          knowledge_concept_id: string | null;
          lesson_id: string | null;
          model_answer: string | null;
          options: string[] | null;
          owner_id: string | null;
          pairs: Json | null;
          passage: string | null;
          prompt: string;
          question_type: string;
          rubric: Json | null;
          topic: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          answers?: string[] | null;
          chapter_id: string;
          concept_id?: string | null;
          correct_index?: number | null;
          created_at?: string;
          difficulty?: number;
          explanation?: string | null;
          fact_ids?: string[];
          id: string;
          is_published?: boolean;
          knowledge_concept_id?: string | null;
          lesson_id?: string | null;
          model_answer?: string | null;
          options?: string[] | null;
          owner_id?: string | null;
          pairs?: Json | null;
          passage?: string | null;
          prompt: string;
          question_type: string;
          rubric?: Json | null;
          topic: string;
          updated_at?: string;
        };
        Update: {
          answers?: string[] | null;
          chapter_id?: string;
          concept_id?: string | null;
          correct_index?: number | null;
          created_at?: string;
          difficulty?: number;
          explanation?: string | null;
          fact_ids?: string[];
          id?: string;
          is_published?: boolean;
          knowledge_concept_id?: string | null;
          lesson_id?: string | null;
          model_answer?: string | null;
          options?: string[] | null;
          owner_id?: string | null;
          pairs?: Json | null;
          passage?: string | null;
          prompt?: string;
          question_type?: string;
          rubric?: Json | null;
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
            foreignKeyName: "practice_questions_knowledge_concept_id_fkey";
            columns: ["knowledge_concept_id"];
            isOneToOne: false;
            referencedRelation: "knowledge_concepts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "practice_questions_lesson_id_fkey";
            columns: ["lesson_id"];
            isOneToOne: false;
            referencedRelation: "lessons";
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
      practice_session_items: {
        Row: {
          flashcard_id: string | null;
          position: number;
          question_id: string | null;
          session_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          flashcard_id?: string | null;
          position: number;
          question_id?: string | null;
          session_id: string;
          user_id: string;
        };
        Update: {
          flashcard_id?: string | null;
          position?: number;
          question_id?: string | null;
          session_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "practice_session_items_flashcard_id_fkey";
            columns: ["flashcard_id"];
            isOneToOne: false;
            referencedRelation: "flashcards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "practice_session_items_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "practice_questions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "practice_session_items_session_id_user_id_fkey";
            columns: ["session_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "practice_sessions";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      practice_sessions: {
        Row: {
          answered_items: number;
          completed_at: string | null;
          correct_items: number;
          created_at: string;
          focus: string;
          id: string;
          mode: string;
          note: string | null;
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
          focus?: string;
          id?: string;
          mode: string;
          note?: string | null;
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
          focus?: string;
          id?: string;
          mode?: string;
          note?: string | null;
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
      search_chunks: {
        Row: {
          concept_id: string | null;
          content: string;
          content_hash: string;
          document_id: string | null;
          embedding: string | null;
          id: string;
          kind: string;
          page: number | null;
          part: number;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          concept_id?: string | null;
          content: string;
          content_hash: string;
          document_id?: string | null;
          embedding?: string | null;
          id?: string;
          kind: string;
          page?: number | null;
          part?: number;
          title: string;
          user_id: string;
        };
        Update: {
          concept_id?: string | null;
          content?: string;
          content_hash?: string;
          document_id?: string | null;
          embedding?: string | null;
          id?: string;
          kind?: string;
          page?: number | null;
          part?: number;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "search_chunks_concept_id_user_id_fkey";
            columns: ["concept_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "knowledge_concepts";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "search_chunks_document_id_user_id_fkey";
            columns: ["document_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "uploaded_documents";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "search_chunks_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      student_answers: {
        Row: {
          answer_text: string | null;
          created_at: string;
          feedback: Json | null;
          flashcard_id: string | null;
          graded_at: string | null;
          id: string;
          is_correct: boolean | null;
          matches: number[] | null;
          position: number;
          question_id: string | null;
          rating: string | null;
          score: number | null;
          selected_index: number | null;
          session_id: string;
          status: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          answer_text?: string | null;
          created_at?: string;
          feedback?: Json | null;
          flashcard_id?: string | null;
          graded_at?: string | null;
          id?: string;
          is_correct?: boolean | null;
          matches?: number[] | null;
          position: number;
          question_id?: string | null;
          rating?: string | null;
          score?: number | null;
          selected_index?: number | null;
          session_id: string;
          status?: string;
          user_id: string;
        };
        Update: {
          answer_text?: string | null;
          created_at?: string;
          feedback?: Json | null;
          flashcard_id?: string | null;
          graded_at?: string | null;
          id?: string;
          is_correct?: boolean | null;
          matches?: number[] | null;
          position?: number;
          question_id?: string | null;
          rating?: string | null;
          score?: number | null;
          selected_index?: number | null;
          session_id?: string;
          status?: string;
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
      study_plans: {
        Row: {
          created_at: string;
          minutes: number;
          note: string | null;
          plan_date: string;
          steps: NonNullable<Json>;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          minutes: number;
          note?: string | null;
          plan_date: string;
          steps: NonNullable<Json>;
          user_id: string;
        };
        Update: {
          created_at?: string;
          minutes?: number;
          note?: string | null;
          plan_date?: string;
          steps?: NonNullable<Json>;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "study_plans_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      study_reminders: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          last_sent_on: string | null;
          p256dh: string;
          remind_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          last_sent_on?: string | null;
          p256dh: string;
          remind_at: string;
          user_id: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          last_sent_on?: string | null;
          p256dh?: string;
          remind_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "study_reminders_user_id_fkey";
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
      tutor_conversations: {
        Row: {
          created_at: string;
          id: string;
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          title: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tutor_conversations_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      tutor_messages: {
        Row: {
          action: string | null;
          conversation_id: string;
          created_at: string;
          id: string;
          number: number;
          parts: NonNullable<Json>;
          role: string;
          sources: NonNullable<Json>;
          stopped: boolean;
          text: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          action?: string | null;
          conversation_id: string;
          created_at?: string;
          id?: string;
          number?: never;
          parts?: NonNullable<Json>;
          role: string;
          sources?: NonNullable<Json>;
          stopped?: boolean;
          text: string;
          user_id: string;
        };
        Update: {
          action?: string | null;
          conversation_id?: string;
          created_at?: string;
          id?: string;
          number?: never;
          parts?: NonNullable<Json>;
          role?: string;
          sources?: NonNullable<Json>;
          stopped?: boolean;
          text?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tutor_messages_conversation_id_user_id_fkey";
            columns: ["conversation_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "tutor_conversations";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      tutor_usage: {
        Row: {
          day: string;
          questions: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          day: string;
          questions?: number;
          user_id: string;
        };
        Update: {
          day?: string;
          questions?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tutor_usage_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      uploaded_documents: {
        Row: {
          content_hash: string | null;
          created_at: string;
          file_name: string;
          id: string;
          language: string | null;
          mime_type: string;
          outline: NonNullable<Json>;
          page_count: number | null;
          size_bytes: number;
          status: string;
          storage_path: string;
          summary: string | null;
          title: string | null;
          updated_at: string;
          uploaded_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          content_hash?: string | null;
          created_at?: string;
          file_name: string;
          id?: string;
          language?: string | null;
          mime_type: string;
          outline?: NonNullable<Json>;
          page_count?: number | null;
          size_bytes: number;
          status?: string;
          storage_path: string;
          summary?: string | null;
          title?: string | null;
          updated_at?: string;
          uploaded_at?: string | null;
          user_id: string;
        };
        Update: {
          content_hash?: string | null;
          created_at?: string;
          file_name?: string;
          id?: string;
          language?: string | null;
          mime_type?: string;
          outline?: NonNullable<Json>;
          page_count?: number | null;
          size_bytes?: number;
          status?: string;
          storage_path?: string;
          summary?: string | null;
          title?: string | null;
          updated_at?: string;
          uploaded_at?: string | null;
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
      written_exam_answers: {
        Row: {
          answer_text: string;
          exam_id: string;
          feedback: Json | null;
          is_counted: boolean | null;
          is_flagged: boolean;
          question_id: string;
          saved_at: string | null;
          score: number | null;
          selected_index: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          answer_text?: string;
          exam_id: string;
          feedback?: Json | null;
          is_counted?: boolean | null;
          is_flagged?: boolean;
          question_id: string;
          saved_at?: string | null;
          score?: number | null;
          selected_index?: number | null;
          user_id: string;
        };
        Update: {
          answer_text?: string;
          exam_id?: string;
          feedback?: Json | null;
          is_counted?: boolean | null;
          is_flagged?: boolean;
          question_id?: string;
          saved_at?: string | null;
          score?: number | null;
          selected_index?: number | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "written_exam_answers_question_id_exam_id_user_id_fkey";
            columns: ["question_id", "exam_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "written_exam_questions";
            referencedColumns: ["id", "exam_id", "user_id"];
          },
        ];
      };
      written_exam_keys: {
        Row: {
          correct_index: number | null;
          criteria: NonNullable<Json>;
          exam_id: string;
          explanation: string | null;
          fact_ids: string[];
          model_answer: string | null;
          question_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          correct_index?: number | null;
          criteria?: NonNullable<Json>;
          exam_id: string;
          explanation?: string | null;
          fact_ids?: string[];
          model_answer?: string | null;
          question_id: string;
          user_id: string;
        };
        Update: {
          correct_index?: number | null;
          criteria?: NonNullable<Json>;
          exam_id?: string;
          explanation?: string | null;
          fact_ids?: string[];
          model_answer?: string | null;
          question_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "written_exam_keys_question_id_exam_id_user_id_fkey";
            columns: ["question_id", "exam_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "written_exam_questions";
            referencedColumns: ["id", "exam_id", "user_id"];
          },
        ];
      };
      written_exam_questions: {
        Row: {
          chapter_id: string | null;
          exam_id: string;
          id: string;
          lesson_id: string | null;
          options: string[] | null;
          part: number;
          part_group: number;
          passage: string | null;
          points: number;
          position: number;
          prompt: string;
          topic: string;
          type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          chapter_id?: string | null;
          exam_id: string;
          id?: string;
          lesson_id?: string | null;
          options?: string[] | null;
          part: number;
          part_group: number;
          passage?: string | null;
          points: number;
          position: number;
          prompt: string;
          topic: string;
          type: string;
          user_id: string;
        };
        Update: {
          chapter_id?: string | null;
          exam_id?: string;
          id?: string;
          lesson_id?: string | null;
          options?: string[] | null;
          part?: number;
          part_group?: number;
          passage?: string | null;
          points?: number;
          position?: number;
          prompt?: string;
          topic?: string;
          type?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "written_exam_questions_chapter_id_fkey";
            columns: ["chapter_id"];
            isOneToOne: false;
            referencedRelation: "curriculum_chapters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "written_exam_questions_exam_id_user_id_fkey";
            columns: ["exam_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "written_exams";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "written_exam_questions_lesson_id_fkey";
            columns: ["lesson_id"];
            isOneToOne: false;
            referencedRelation: "lessons";
            referencedColumns: ["id"];
          },
        ];
      };
      written_exams: {
        Row: {
          attempts: number;
          created_at: string;
          deadline_at: string | null;
          draft: Json | null;
          duration_minutes: number | null;
          grade: number | null;
          graded_at: string | null;
          id: string;
          is_stopped: boolean;
          last_error: string | null;
          lease_id: string | null;
          lease_until: string | null;
          next_attempt_at: string;
          parts: NonNullable<Json>;
          settings: NonNullable<Json>;
          started_at: string | null;
          status: string;
          submitted_at: string | null;
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          created_at?: string;
          deadline_at?: string | null;
          draft?: Json | null;
          duration_minutes?: number | null;
          grade?: number | null;
          graded_at?: string | null;
          id?: string;
          is_stopped?: boolean;
          last_error?: string | null;
          lease_id?: string | null;
          lease_until?: string | null;
          next_attempt_at?: string;
          parts: NonNullable<Json>;
          settings: NonNullable<Json>;
          started_at?: string | null;
          status?: string;
          submitted_at?: string | null;
          title: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          attempts?: number;
          created_at?: string;
          deadline_at?: string | null;
          draft?: Json | null;
          duration_minutes?: number | null;
          grade?: number | null;
          graded_at?: string | null;
          id?: string;
          is_stopped?: boolean;
          last_error?: string | null;
          lease_id?: string | null;
          lease_until?: string | null;
          next_attempt_at?: string;
          parts?: NonNullable<Json>;
          settings?: NonNullable<Json>;
          started_at?: string | null;
          status?: string;
          submitted_at?: string | null;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "written_exams_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      chapter_mastery: {
        Row: {
          answers: number;
          chapter_id: string | null;
          mastery: number | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      learning_history: {
        Row: {
          answered: number | null;
          chapter_id: string | null;
          focus: string | null;
          happened_at: string | null;
          kind: string | null;
          mode: string | null;
          ref_id: string | null;
          score: number | null;
          title: string | null;
          total: number | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      learning_results: {
        Row: {
          answered_at: string | null;
          application: number | null;
          chapter_id: string | null;
          format: string | null;
          item_id: string | null;
          knowledge: number | null;
          lesson_id: string | null;
          score: number | null;
          source: string | null;
          topic: string | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      lesson_sources: {
        Row: {
          concept_count: number;
          document_count: number;
          is_changing: boolean | null;
          lesson_id: string;
          source_key: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "lesson_concepts_lesson_id_fkey";
            columns: ["lesson_id"];
            isOneToOne: false;
            referencedRelation: "lessons";
            referencedColumns: ["id"];
          },
        ];
      };
      question_results: {
        Row: {
          answers: number;
          last_answered_at: string | null;
          last_correct: boolean | null;
          last_score: number | null;
          question_id: string | null;
          user_id: string;
          wrong_answers: number;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "student_answers_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "practice_questions";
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
      topic_results: {
        Row: {
          answers: number;
          chapter_id: string;
          knowledge_concept_id: string | null;
          last_answered_at: string | null;
          lesson_id: string | null;
          recent_score: number | null;
          topic: string;
          user_id: string;
          wrong_answers: number;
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
            foreignKeyName: "practice_questions_lesson_id_fkey";
            columns: ["lesson_id"];
            isOneToOne: false;
            referencedRelation: "lessons";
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
          user_id: string | null;
          week_start: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Functions: {
      add_starter_material: { Args: { p_material: Json; p_user_id: string }; Returns: boolean };
      advance_oral_exam: {
        Args: {
          p_coverage: string;
          p_elapsed: number;
          p_examination_id: string;
          p_finished: boolean;
          p_question: Json;
          p_step: number;
        };
        Returns: boolean;
      };
      assign_document_concepts: {
        Args: { p_document_id: string; p_matches: Json };
        Returns: undefined;
      };
      claim_document_job: {
        Args: { p_lease_seconds: number };
        Returns: {
          attempts: number;
          can_retry: boolean;
          created_at: string;
          document_id: string;
          finished_at: string | null;
          id: string;
          last_error: string | null;
          lease_id: string | null;
          lease_until: string | null;
          next_attempt_at: string;
          progress: number;
          started_at: string | null;
          status: string;
          step: string;
          updated_at: string;
          user_id: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "document_processing_jobs";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      claim_lesson: {
        Args: { p_lease_seconds: number };
        Returns: {
          attempts: number;
          content: Json | null;
          created_at: string;
          draft: Json | null;
          is_starter: boolean;
          last_error: string | null;
          lease_id: string | null;
          lease_until: string | null;
          lesson_id: string;
          next_attempt_at: string;
          source_key: string | null;
          status: string;
          updated_at: string;
          user_id: string;
          written_at: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "lesson_contents";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      claim_oral_exam_grading: {
        Args: { p_examination_id: string; p_lease_seconds: number };
        Returns: boolean;
      };
      claim_written_exam: {
        Args: { p_lease_seconds: number };
        Returns: {
          attempts: number;
          created_at: string;
          deadline_at: string | null;
          draft: Json | null;
          duration_minutes: number | null;
          grade: number | null;
          graded_at: string | null;
          id: string;
          is_stopped: boolean;
          last_error: string | null;
          lease_id: string | null;
          lease_until: string | null;
          next_attempt_at: string;
          parts: NonNullable<Json>;
          settings: NonNullable<Json>;
          started_at: string | null;
          status: string;
          submitted_at: string | null;
          title: string;
          updated_at: string;
          user_id: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "written_exams";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      close_expired_exams: { Args: Record<PropertyKey, never>; Returns: undefined };
      count_ai_use: {
        Args: { p_kind: string; p_limit: number; p_user_id: string };
        Returns: boolean;
      };
      count_oral_exam: { Args: { p_limit: number; p_user_id: string }; Returns: boolean };
      count_tutor_question: { Args: { p_limit: number; p_user_id: string }; Returns: boolean };
      count_voice_connection: {
        Args: { p_examination_id: string; p_limit: number };
        Returns: boolean;
      };
      create_written_exam: {
        Args: {
          p_draft: Json;
          p_limit: number;
          p_minutes: number;
          p_parts: Json;
          p_settings: Json;
          p_title: string;
          p_user_id: string;
        };
        Returns: string;
      };
      queue_outdated_lessons: { Args: { p_user_id: string }; Returns: number };
      record_lesson_check: { Args: { p_answers: number[]; p_lesson_id: string }; Returns: number };
      record_study_time: { Args: { p_seconds: number }; Returns: undefined };
      refresh_practice_material: { Args: { p_user_id: string }; Returns: undefined };
      refresh_search_chunks: { Args: { p_user_id: string }; Returns: number };
      retry_written_exam: { Args: { p_exam_id: string }; Returns: undefined };
      reuse_chunk_embeddings: { Args: { p_user_id: string }; Returns: number };
      save_chunk_embeddings: { Args: { p_rows: Json }; Returns: undefined };
      save_concept_merge: {
        Args: { p_concept_id: string; p_conflicts: Json; p_fact_ids: string[]; p_statements: Json };
        Returns: boolean;
      };
      save_lesson_plan: {
        Args: { p_chapters: Json; p_concepts: Json; p_lessons: Json; p_user_id: string };
        Returns: undefined;
      };
      save_oral_exam_report: {
        Args: { p_answers: Json; p_examination_id: string; p_report: Json };
        Returns: undefined;
      };
      save_oral_exam_turns: {
        Args: { p_examination_id: string; p_turns: Json };
        Returns: undefined;
      };
      save_section_analysis: { Args: { p_facts: Json; p_sections: Json }; Returns: undefined };
      save_study_reminder: {
        Args: { p_auth: string; p_endpoint: string; p_p256dh: string; p_remind_at: string };
        Returns: undefined;
      };
      save_written_answers: { Args: { p_answers: Json; p_exam_id: string }; Returns: boolean };
      save_written_exam_grades: {
        Args: { p_answers: Json; p_exam_id: string; p_grade: number; p_lease_id: string };
        Returns: boolean;
      };
      save_written_exam_questions: {
        Args: { p_exam_id: string; p_lease_id: string; p_questions: Json };
        Returns: boolean;
      };
      search_study_material: {
        Args: {
          p_concepts?: number;
          p_embedding?: string;
          p_passages?: number;
          p_question: string;
          p_words: string[];
        };
        Returns: {
          concept_id: string;
          content: string;
          document_id: string;
          id: string;
          kind: string;
          page: number;
          similarity: number;
          title: string;
          word_score: number;
        }[];
      };
      start_oral_exam: {
        Args: {
          p_first: Json;
          p_minutes: number;
          p_mode: string;
          p_questions: Json;
          p_user_id: string;
          p_with_help?: boolean;
        };
        Returns: string;
      };
      start_written_exam: { Args: { p_exam_id: string }; Returns: undefined };
      submit_written_exam: { Args: { p_exam_id: string }; Returns: undefined };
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
