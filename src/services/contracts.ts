import type {
  AppNotification,
  Chapter,
  ChatMessage,
  LearningSummary,
  MockExam,
  NextLesson,
  OralExam,
  PlanStep,
  PracticeItem,
  PracticeMode,
  Profile,
  Statistics,
  StudyDocument,
  WeakTopic,
} from "@/types/domain";

/**
 * Data the pages read. `src/services/supabase` implements learning, practice and
 * profile; `src/services/sample` fills in the rest until their backend exists.
 */
export interface LearningService {
  getChapters(): Promise<Chapter[]>;
  getChapter(id: string): Promise<Chapter | null>;
  getSummary(): Promise<LearningSummary>;
  /** Null when no lesson exists yet. */
  getNextLesson(): Promise<NextLesson | null>;
  getTodayPlan(): Promise<PlanStep[]>;
  getWeakTopics(): Promise<WeakTopic[]>;
  getStatistics(): Promise<Statistics>;
  getNotifications(): Promise<AppNotification[]>;
}

export interface PracticeService {
  /** One round of items, in random order. */
  getItems(mode: PracticeMode): Promise<PracticeItem[]>;
  /** How many items one round of each mode has. */
  countItems(): Promise<Record<PracticeMode, number>>;
}

export interface ProfileService {
  getProfile(): Promise<Profile>;
}

export interface ExamService {
  getMockExam(): Promise<MockExam>;
  getOralExam(): Promise<OralExam>;
}

export interface MaterialsService {
  getDocuments(): Promise<StudyDocument[]>;
}

export interface TutorService {
  getSampleConversation(): Promise<ChatMessage[]>;
  getSuggestedQuestions(): Promise<string[]>;
}

export interface Services {
  learning: LearningService;
  practice: PracticeService;
  profile: ProfileService;
  exams: ExamService;
  materials: MaterialsService;
  tutor: TutorService;
}

/*
 * Integration points for later phases. They have no implementation yet; the
 * matching flags in `src/config/capabilities.ts` are off.
 */

/** OpenAI: streams a tutor answer. Must run on the server, never with a key in the browser. */
export interface TutorGateway {
  streamAnswer(history: ChatMessage[], signal: AbortSignal): AsyncIterable<string>;
}

/** Voice: speech to text for the student, text to speech for the examiner. */
export interface SpeechGateway {
  transcribe(audio: Blob): Promise<string>;
  synthesize(text: string): Promise<Blob>;
}

/** Storage and analysis of uploaded study materials. */
export interface DocumentProcessor {
  upload(file: File): Promise<StudyDocument>;
  getStatus(documentId: string): Promise<StudyDocument["status"]>;
}
