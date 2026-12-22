/**
 * Domain model shared by the UI and the services. Kept free of React and of any
 * backend SDK so the same types can describe Supabase rows later.
 */

export type ChapterIcon =
  | "scroll"
  | "flag"
  | "star"
  | "users"
  | "vote"
  | "heart"
  | "scale"
  | "shield"
  | "columns"
  | "landmark"
  | "gavel"
  | "layers";

export type CompletionStatus = "not-started" | "in-progress" | "completed";

export interface Lesson {
  id: string;
  title: string;
  minutes: number;
  completed: boolean;
}

export interface Chapter {
  id: string;
  order: number;
  title: string;
  description: string;
  icon: ChapterIcon;
  lessons: Lesson[];
  /** Average practice grade in this chapter, or null before any practice. */
  mastery: number | null;
}

/** What the student sets in the settings page. */
export interface Preferences {
  displayName: string;
  /** yyyy-mm-dd, or "" when not set. */
  examDate: string;
  dailyGoalMinutes: number;
  textSize: "normal" | "large";
  reduceMotion: boolean;
}

export interface Profile {
  email: string;
  preferences: Preferences;
}

export interface LearningSummary {
  overallProgress: number;
  lessonsCompleted: number;
  lessonsTotal: number;
  /** Null before any question was answered. */
  averageGrade: number | null;
  studyMinutesThisWeek: number;
  streakDays: number;
}

export interface NextLesson {
  chapterId: string;
  chapterTitle: string;
  lesson: Lesson;
}

export type PlanStepKind = "lesson" | "practice" | "flashcards";

export interface PlanStep {
  id: string;
  kind: PlanStepKind;
  title: string;
  minutes: number;
  href: string;
}

export interface WeakTopic {
  chapterId: string;
  title: string;
  mastery: number;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  href: string;
}

export interface StudyDay {
  /** Short Hebrew weekday, for example "א׳". */
  label: string;
  fullLabel: string;
  minutes: number;
}

export interface GradePoint {
  label: string;
  grade: number;
}

export interface Statistics {
  /** The current week, Sunday to Saturday. */
  week: StudyDay[];
  /** One point for every week with answers, oldest first. */
  grades: GradePoint[];
  /** Study minutes for the last 5 weeks, oldest first, Sunday to Saturday. */
  activity: number[][];
}

export type PracticeMode = "multiple-choice" | "open" | "flashcards" | "mixed";

export interface MultipleChoiceQuestion {
  type: "multiple-choice";
  id: string;
  topic: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface OpenQuestion {
  type: "open";
  id: string;
  topic: string;
  prompt: string;
  /** What a full answer should include. Used for self-assessment. */
  criteria: string[];
  modelAnswer: string;
}

export interface Flashcard {
  type: "flashcard";
  id: string;
  topic: string;
  term: string;
  definition: string;
}

export type PracticeItem = MultipleChoiceQuestion | OpenQuestion | Flashcard;

export interface ExamQuestion {
  id: string;
  prompt: string;
  points: number;
}

export interface ExamPart {
  id: string;
  title: string;
  instructions: string;
  points: number;
  source?: { title: string; text: string };
  /** How many of the questions the student has to answer. */
  required: number;
  questions: ExamQuestion[];
}

export interface MockExam {
  id: string;
  title: string;
  durationMinutes: number;
  parts: ExamPart[];
}

export type ChatRole = "student" | "tutor" | "system";

export interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
  sample?: boolean;
}

export interface OralExamTurn {
  id: string;
  question: string;
  sampleAnswer: string;
}

export interface OralExam {
  durationMinutes: number;
  turns: OralExamTurn[];
}

export type DocumentStatus = "ready" | "processing" | "queued" | "failed" | "local";

export interface StudyDocument {
  id: string;
  fileName: string;
  sizeBytes: number;
  uploadedAt: string;
  status: DocumentStatus;
  sample: boolean;
}
