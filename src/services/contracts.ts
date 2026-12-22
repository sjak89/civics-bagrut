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
  Statistics,
  StudyDocument,
  WeakTopic,
} from "@/types/domain";

/**
 * Data the pages read. Today `src/services/sample` implements this contract; in
 * the next phase a Supabase implementation replaces it in `src/services/index.ts`
 * and no page or component has to change.
 */
export interface LearningService {
  getChapters(): Promise<Chapter[]>;
  getChapter(id: string): Promise<Chapter | null>;
  getSummary(): Promise<LearningSummary>;
  getNextLesson(): Promise<NextLesson>;
  getTodayPlan(): Promise<PlanStep[]>;
  getWeakTopics(): Promise<WeakTopic[]>;
  getStatistics(): Promise<Statistics>;
  getNotifications(): Promise<AppNotification[]>;
}

export interface PracticeService {
  getItems(mode: PracticeMode): Promise<PracticeItem[]>;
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
