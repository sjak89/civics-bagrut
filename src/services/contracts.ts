import type {
  AppNotification,
  Chapter,
  DocumentDetails,
  DocumentPage,
  KnowledgeChapter,
  KnowledgeConcept,
  LearningSummary,
  LessonDetails,
  MockExam,
  NextLesson,
  OralExamDetails,
  OralExamListItem,
  PlanStep,
  PracticeOverview,
  PracticeRound,
  Profile,
  SavedLesson,
  Statistics,
  StudyDocument,
  TutorConversation,
  TutorMessage,
  WeakTopic,
} from "@/types/domain";

/**
 * Data the pages read. `src/services/supabase` implements most of it; `src/services/sample` fills in the rest until their backend exists.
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

export interface LessonsService {
  /** Null when there is no such lesson in that chapter. */
  getLesson(chapterId: string, lessonId: string): Promise<LessonDetails | null>;
  /** Every lesson with a bookmark or a highlight, in the order of the course. */
  getSaved(): Promise<SavedLesson[]>;
}

export interface PracticeService {
  /** What the student can practise now, and what to work on. */
  getOverview(): Promise<PracticeOverview>;
  /** A round with the answers so far. Null when there is no such round. */
  getRound(id: string): Promise<PracticeRound | null>;
}

export interface ProfileService {
  getProfile(): Promise<Profile>;
}

export interface ExamService {
  getMockExam(): Promise<MockExam>;
}

export interface MaterialsService {
  /** Newest first. Files that are still being sent are left out. */
  getDocuments(): Promise<StudyDocument[]>;
  getDocument(id: string): Promise<DocumentDetails | null>;
  /** The text that was read from each page. */
  getPages(documentId: string): Promise<DocumentPage[]>;
  /** The curriculum chapters that the student's documents cover. */
  getKnowledgeChapters(): Promise<KnowledgeChapter[]>;
  getKnowledge(chapterId: string | null): Promise<KnowledgeConcept[]>;
}

export interface TutorService {
  /** The one with the newest message first. */
  getConversations(): Promise<TutorConversation[]>;
  /** Null when there is no such conversation. */
  getMessages(conversationId: string): Promise<TutorMessage[] | null>;
  /** Concepts from the student's own material, for starting a conversation. */
  getTopics(): Promise<string[]>;
}

export interface OralExamService {
  /** Newest first. */
  getExams(): Promise<OralExamListItem[]>;
  /** Null when there is no such examination. */
  getExam(id: string): Promise<OralExamDetails | null>;
}

export interface Services {
  oralExam: OralExamService;
  learning: LearningService;
  lessons: LessonsService;
  practice: PracticeService;
  profile: ProfileService;
  exams: ExamService;
  materials: MaterialsService;
  tutor: TutorService;
}
