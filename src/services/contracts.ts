import type {
  AppNotification,
  Chapter,
  DocumentDetails,
  DocumentPage,
  ExamChapter,
  History,
  HistoryKind,
  Insights,
  KnowledgeChapter,
  KnowledgeConcept,
  LearningSummary,
  LessonDetails,
  NextLesson,
  OralExamDetails,
  OralExamListItem,
  PracticeOverview,
  PracticeRound,
  Profile,
  SavedLesson,
  Statistics,
  StudyPlan,
  StudyDocument,
  TutorConversation,
  TutorMessage,
  WrittenExam,
  WrittenExamReport,
  WrittenExamSummary,
} from "@/types/domain";

/**
 * Data the pages read. `src/services/supabase` implements it.
 */
export interface LearningService {
  getChapters(): Promise<Chapter[]>;
  getChapter(id: string): Promise<Chapter | null>;
  getSummary(): Promise<LearningSummary>;
  /** Null when no lesson exists yet. */
  getNextLesson(): Promise<NextLesson | null>;
}

/** What follows from the student's saved results. */
export interface AnalyticsService {
  getInsights(): Promise<Insights>;
  /** Today's plan. It is made and saved on the first visit of the day. */
  getTodayPlan(): Promise<StudyPlan>;
  /** Replaces the steps of today that are not done yet. Returns how many open steps there are. */
  renewPlan(): Promise<number>;
  getStatistics(): Promise<Statistics>;
  /** What the student did, newest first. `before` continues an earlier list. */
  getHistory(options: { kind: HistoryKind | null; before: string | null }): Promise<History>;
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

export interface WrittenExamsService {
  /** Newest first. Exams whose time is over are handed in before the reading. */
  getExams(): Promise<WrittenExamSummary[]>;
  /** The exam with its questions and answers, without the correct answers. Null when unknown. */
  getExam(id: string): Promise<WrittenExam | null>;
  /** Null until the exam was graded. */
  getReport(id: string): Promise<WrittenExamReport | null>;
  /** The chapters that an exam can be about. */
  getChapters(): Promise<ExamChapter[]>;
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
  analytics: AnalyticsService;
  oralExam: OralExamService;
  learning: LearningService;
  lessons: LessonsService;
  practice: PracticeService;
  profile: ProfileService;
  materials: MaterialsService;
  tutor: TutorService;
  writtenExams: WrittenExamsService;
}
