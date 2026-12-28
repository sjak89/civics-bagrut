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

/**
 * - no-material: the topic is in the syllabus, and nothing in the student's files covers it
 * - unwritten: there is material, and the lesson is written when it is first opened
 */
export type LessonState = "no-material" | "unwritten" | "writing" | "ready" | "failed";

export interface Lesson {
  id: string;
  title: string;
  minutes: number;
  completed: boolean;
  state: LessonState;
  /** How many concepts from the student's files the lesson teaches. */
  conceptCount: number;
  /** How far the student read, 0 to 100. */
  position: number;
  /** Best result of the check at the end, or null before any try. */
  checkScore: number | null;
}

export interface Chapter {
  id: string;
  order: number;
  title: string;
  description: string;
  icon: ChapterIcon;
  /** True for a chapter that was added because of the student's files, outside the syllabus. */
  isOwn: boolean;
  lessons: Lesson[];
  /** Average of the last results in this chapter, from practice and exams. Null before any. */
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
  /** From finished lessons and their checks. */
  points: number;
}

export interface NextLesson {
  chapterId: string;
  chapterTitle: string;
  lesson: Lesson;
}

/* ---------- Analytics ---------- */

/** What opens when the student follows a recommendation or a step of the plan. */
export type StudyAction =
  { type: "link"; href: string } | { type: "round"; input: PracticeRoundInput };

/** The choices for a new practice round. The same as the input of `/api/practice/rounds`. */
export interface PracticeRoundInput {
  mode: PracticeMode;
  focus: PracticeFocus;
  chapterId?: string;
  topic?: string;
  difficulty: Difficulty | null;
  count: number;
}

/**
 * How well a topic is known. It takes three results to say anything, and a topic is weak only
 * when several of the last answers were wrong.
 */
export type TopicLevel = "strong" | "medium" | "weak" | "unknown";

export interface TopicInsight {
  topic: string;
  chapterId: string;
  chapterTitle: string;
  lessonId: string | null;
  level: TopicLevel;
  /** Average of the last results, 0 to 100. */
  score: number;
  /** How many results `score` is made of, and how many of those were wrong. */
  recent: number;
  recentWrong: number;
  /** All results so far, and the wrong ones. */
  answers: number;
  wrongAnswers: number;
  /** How well concepts are presented, and used on a case. Null with fewer than two results. */
  knowledge: number | null;
  application: number | null;
  lastAnsweredAt: string;
}

export type RecommendationKind =
  | "review"
  | "apply"
  | "open"
  | "mistakes"
  | "flashcards"
  | "rubric"
  | "lesson"
  | "decline"
  | "exam"
  | "progress";

export interface Recommendation {
  id: string;
  kind: RecommendationKind;
  title: string;
  /** The saved results it follows from, in words. */
  reason: string;
  action: StudyAction | null;
  actionLabel: string;
}

export type PlanStepKind =
  "lesson" | "practice" | "flashcards" | "mistakes" | "oral" | "written" | "materials";

export interface PlanStep {
  id: string;
  kind: PlanStepKind;
  title: string;
  /** Why it is in today's plan. */
  reason: string;
  minutes: number;
  action: StudyAction;
  isDone: boolean;
}

export interface StudyPlan {
  steps: PlanStep[];
  /** What the length of the day and the order follow from. */
  note: string | null;
}

export interface Insights {
  /** The weakest first. */
  weak: TopicInsight[];
  /** The best known first. */
  strong: TopicInsight[];
  /** Topics with too few results to judge. */
  undecided: number;
  recommendations: Recommendation[];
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
  id: string;
  label: string;
  grade: number;
  /** For example "12 תשובות". */
  detail: string;
}

export type GradeSource = "practice" | "check" | "oral" | "written";

export interface Statistics {
  /** The current week, Sunday to Saturday. */
  week: StudyDay[];
  /** Study minutes of the last 8 weeks, oldest first. */
  weeks: StudyDay[];
  /** All of the study time so far. */
  totalMinutes: number;
  /** Study minutes for the last 5 weeks, oldest first, Sunday to Saturday. */
  activity: number[][];
  /** One point for every week with results from any source, oldest first. */
  grades: GradePoint[];
  averages: { source: GradeSource; average: number | null; count: number }[];
  oral: GradePoint[];
  written: GradePoint[];
  mistakes: {
    /** Practice questions that were answered wrong at least once. */
    questions: number;
    /** Those whose last answer was right. */
    repaired: number;
    /** Questions that went wrong more than once and are still wrong. */
    repeated: { id: string; topic: string; prompt: string; wrongAnswers: number }[];
    repeatedCount: number;
  };
  cards: {
    reviewed: number;
    due: number;
    /** Cards that come back only after two weeks or more. */
    longTerm: number;
    /** How the student rated cards that were seen before, in the last 30 days. */
    ratings: Record<CardRating, number>;
    /** The share of those that was known, 0 to 100. Null with fewer than 5. */
    retention: number | null;
  };
}

export type HistoryKind = "lesson" | "check" | "practice" | "oral" | "written";

export interface HistoryItem {
  id: string;
  kind: HistoryKind;
  at: string;
  title: string;
  detail: string;
  score: number | null;
  href: string;
}

export interface HistoryDay {
  /** yyyy-mm-dd in Israel time. */
  date: string;
  studyMinutes: number;
  items: HistoryItem[];
}

export interface History {
  days: HistoryDay[];
  /** Continues from here. Null at the end. */
  next: string | null;
}

/* ---------- Practice ---------- */

export type PracticeMode =
  "multiple-choice" | "open" | "fill-blank" | "matching" | "flashcards" | "mixed";

/** mistakes: questions that were answered wrong. weak: topics with low grades. */
export type PracticeFocus = "all" | "mistakes" | "weak";

/** 1: recall. 2: understanding. 3: applying to a new case. */
export type Difficulty = 1 | 2 | 3;

interface PracticeQuestionBase {
  topic: string;
  /** Null for flashcards. */
  difficulty: Difficulty | null;
  /** The question itself. The right answer is not part of it. */
  prompt: string;
  /** An invented case that the question refers to. */
  passage: string | null;
}

export type PracticeQuestion = PracticeQuestionBase &
  (
    | { type: "multiple-choice"; options: string[] }
    | { type: "open" }
    /** `prompt` has "____" where the words are missing. */
    | { type: "fill-blank" }
    | { type: "matching"; terms: string[]; definitions: string[] }
    /** `prompt` is the front of the card. */
    | { type: "flashcard"; back: string }
  );

export type CardRating = "known" | "almost" | "unknown";

/** What the student sends. */
export type PracticeAnswer =
  | { type: "multiple-choice"; selectedIndex: number }
  | { type: "open"; text: string }
  | { type: "fill-blank"; text: string }
  /** For each term, the place of the chosen definition in the list that was shown. */
  | { type: "matching"; matches: number[] }
  | { type: "flashcard"; rating: CardRating };

/** What the student sees after answering: the right answer, and the grade. */
export type PracticeSolution =
  | { type: "multiple-choice"; correctIndex: number; explanation: string }
  | { type: "open"; modelAnswer: string; rubric: RubricCriterion[]; grade: OpenGrade | null }
  | { type: "fill-blank"; answer: string; explanation: string | null; isTypo: boolean }
  | { type: "matching"; matches: number[] }
  /** When the card comes back, for example "מחר". */
  | { type: "flashcard"; due: string };

export interface PracticeResult {
  /** waiting: the answer is saved, and the AI could not grade it yet. */
  status: "graded" | "waiting";
  /** 0 to 100. Null while it is waiting. */
  score: number | null;
  isCorrect: boolean | null;
  solution: PracticeSolution;
  /** Where the material of the question is in the student's documents. */
  sources: KnowledgeSource[];
}

/** One place in a round, with the answer when it was already given. */
export interface PracticeStep {
  position: number;
  question: PracticeQuestion;
  answer: PracticeAnswer | null;
  result: PracticeResult | null;
}

export interface PracticeRound {
  id: string;
  mode: PracticeMode;
  focus: PracticeFocus;
  /** How the round was put together, when it differs from what was asked for. */
  note: string | null;
  steps: PracticeStep[];
}

export interface PracticeRoundSummary {
  id: string;
  mode: PracticeMode;
  focus: PracticeFocus;
  createdAt: string;
  answered: number;
  total: number;
  /** Average of the graded questions. Null for flashcards and before the first grade. */
  score: number | null;
}

/** A topic that the student got wrong more than once and does not know yet. */
export interface RecurringMistake {
  topic: string;
  chapterId: string;
  chapterTitle: string;
  wrongAnswers: number;
  answers: number;
  recentScore: number;
}

/** What often costs points in open answers, for example missing terms. */
export interface RecurringGap {
  dimension: RubricDimension;
  /** In how many of the last `answers` open answers it was missing. */
  times: number;
  answers: number;
  average: number;
}

export interface PracticeOverview {
  chapters: {
    id: string;
    title: string;
    /** Concepts from the student's documents. */
    conceptCount: number;
    lessons: { id: string; title: string }[];
  }[];
  hasMaterial: boolean;
  cards: { due: number; fresh: number; total: number; nextDueAt: string | null };
  mistakes: number;
  weakTopics: number;
  waiting: number;
  recurring: RecurringMistake[];
  gaps: RecurringGap[];
  rounds: PracticeRoundSummary[];
}

/* ---------- The rubric of open answers ---------- */

/** One thing that a full answer contains, and what it is worth. */
export interface RubricCriterion {
  text: string;
  points: number;
  /** application: connects the concept to the case in the question. knowledge when missing. */
  kind?: "knowledge" | "application";
}

export type CriterionLevel = "full" | "partial" | "none";

export interface CriterionResult {
  met: CriterionLevel;
  /** The student's own words that earned the points. Empty for "none". */
  evidence: string;
  /** What is missing, or why it counts. */
  note: string;
}

export type RubricDimension =
  | "accuracy"
  | "understanding"
  | "terminology"
  | "relevance"
  | "knowledge"
  | "application"
  | "completeness";

/** The grade of an open answer, by the rubric in `src/server/questions/grade.ts`. */
export interface OpenGrade {
  /** 0 to 100. */
  score: number;
  /** 0 to 100, or null when the question does not test it. */
  dimensions: Record<RubricDimension, number | null>;
  /** In the order of the question's criteria. */
  criteria: CriterionResult[];
  mistakes: { quote: string; correction: string }[];
  /** Parts of the answer that do not answer the question. They earn nothing. */
  irrelevant: string[];
  improvements: string[];
  feedback: string;
}

/* ---------- The written exam simulator ---------- */

export type WrittenExamStatus = "preparing" | "ready" | "in_progress" | "grading" | "graded";

export interface WrittenExamPart {
  title: string;
  instructions: string;
  points: number;
  /** Questions to choose from: `required` of them count, and each is worth `points`. */
  groups: { required: number; points: number }[];
}

export interface WrittenExamSummary {
  id: string;
  title: string;
  status: WrittenExamStatus;
  createdAt: string;
  submittedAt: string | null;
  /** Null for an exam without a time limit. */
  durationMinutes: number | null;
  deadlineAt: string | null;
  grade: number | null;
  /** True when the server gave up on writing or grading, and the student may ask again. */
  isStopped: boolean;
  /** Why the student is still waiting, in Hebrew. */
  error: string | null;
}

export interface WrittenExamQuestion {
  id: string;
  /** The number on the exam, from 1. */
  number: number;
  part: number;
  group: number;
  type: "multiple-choice" | "open";
  points: number;
  topic: string;
  prompt: string;
  passage: string | null;
  options: string[];
}

export interface WrittenExamAnswer {
  text: string;
  selected: number | null;
  isFlagged: boolean;
}

export interface WrittenExam extends WrittenExamSummary {
  parts: WrittenExamPart[];
  questions: WrittenExamQuestion[];
  /** By question id. */
  answers: Record<string, WrittenExamAnswer>;
}

export interface WrittenExamCriterion extends CriterionResult {
  text: string;
  /** Points of this question that the criterion is worth. */
  points: number;
}

/** What the grading found in one answer. Kept with the answer. */
export interface WrittenExamFeedback {
  criteria: WrittenExamCriterion[];
  mistakes: { quote: string; correction: string }[];
  improvements: string[];
  summary: string;
}

export interface GradedExamQuestion extends WrittenExamQuestion {
  answer: WrittenExamAnswer;
  isAnswered: boolean;
  /** False for an answer beyond the number that the part asked for. */
  isCounted: boolean;
  score: number;
  feedback: WrittenExamFeedback | null;
  correctIndex: number | null;
  explanation: string | null;
  modelAnswer: string | null;
  /** Where the answer appears in the student's documents. */
  sources: KnowledgeSource[];
}

export interface ReviewTopic {
  title: string;
  /** Null when the lesson no longer exists. */
  lesson: { id: string; chapterId: string } | null;
  lostPoints: number;
}

export interface WrittenExamReport {
  exam: WrittenExamSummary;
  parts: (WrittenExamPart & { score: number })[];
  questions: GradedExamQuestion[];
  /** Where the most points were lost, first. */
  review: ReviewTopic[];
  minutesUsed: number;
}

/** A chapter that an exam can be about. */
export interface ExamChapter {
  id: string;
  title: string;
  hasMaterial: boolean;
}

/* ---------- The oral examination ---------- */

export type OralExamMode = "short" | "standard" | "full";
export type OralExamStatus = "in_progress" | "grading" | "completed" | "abandoned";
export type OralExamSkill =
  "intro" | "definition" | "concept" | "example" | "comparison" | "scenario" | "application";
export type ExamDimension =
  | "knowledge"
  | "understanding"
  | "accuracy"
  | "terminology"
  | "application"
  | "completeness"
  | "clarity";

export interface OralExamTurn {
  key: string;
  /** The position of the question that this belongs to. 0 is the opening question. */
  position: number;
  role: "examiner" | "student";
  via: "voice" | "text";
  text: string;
  atSeconds: number;
}

/** Where an examination stands, as the examination room needs it. */
export interface OralExamState {
  id: string;
  mode: OralExamMode;
  step: number;
  position: number;
  /** The question that is being asked now. */
  prompt: string;
  /** The Bagrut examination that it was asked in. Empty in examinations from before that. */
  source: string;
  /** The student chose to be able to ask for an explanation of the answer. */
  withHelp: boolean;
  elapsedSeconds: number;
  /** The examiner has asked everything. Only the goodbye is left. */
  isFinished: boolean;
}

export interface OralExamSession extends OralExamState {
  turns: OralExamTurn[];
}

export interface OralExamListItem {
  id: string;
  mode: OralExamMode;
  status: OralExamStatus;
  startedAt: string;
  minutes: number;
  score: number | null;
}

/** One question in the report. */
export interface OralExamResult {
  position: number;
  prompt: string;
  topic: string;
  source: string;
  skill: OralExamSkill;
  lesson: OralExamLesson | null;
  /** The answer was explained to the student during the examination. */
  helped: boolean;
  /** What the student said, without the examiner. */
  answer: string;
  turns: OralExamTurn[];
  /** Null for the opening question. */
  evaluation: OralExamEvaluation | null;
}

export interface OralExamEvaluation {
  score: number;
  feedback: string;
  criteria: {
    text: string;
    met: "full" | "partial" | "none";
    evidence: string;
    note: string;
    /** Out of 100. Missing in examinations from before the official answer keys. */
    points?: number;
  }[];
  mistakes: { quote: string; correction: string }[];
  missing: string[];
  improvements: string[];
  correctAnswer: string;
}

export interface OralExamLesson {
  id: string;
  chapterId: string;
  title: string;
}

export interface OralExamReport {
  score: number;
  categories: Partial<Record<ExamDimension, number>>;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  practice: string[];
  lessons: OralExamLesson[];
  questionCount: number;
}

export interface OralExamDetails {
  id: string;
  mode: OralExamMode;
  status: OralExamStatus;
  startedAt: string;
  minutes: number;
  withHelp: boolean;
  /** Set while the student can still answer. */
  session: OralExamSession | null;
  gradingError: string | null;
  report: OralExamReport | null;
  results: OralExamResult[];
}

export type DocumentStatus = "pending" | "processing" | "completed" | "needs_review" | "failed";

export type ProcessingStep = "extract" | "read" | "analyze" | "describe" | "merge" | "plan";

/** What a page number counts. Word and text files have no fixed pages. */
export type PageLabel = "page" | "slide" | "part";

export interface StudyDocument {
  id: string;
  fileName: string;
  /** Written by the analysis; null before it finishes. */
  title: string | null;
  sizeBytes: number;
  uploadedAt: string;
  status: DocumentStatus;
  step: ProcessingStep;
  progress: number;
  /** What went wrong in the last attempt, in Hebrew. */
  error: string | null;
  canRetry: boolean;
}

export type FactKind = "definition" | "explanation" | "example" | "fact";

/** One piece of information that was found in a document. */
export interface DocumentFact {
  id: string;
  kind: FactKind;
  concept: string;
  chapterId: string | null;
  statement: string;
  /** The words of the document that the statement rests on. */
  quote: string;
  page: number;
  important: boolean;
}

export interface DocumentDetails extends StudyDocument {
  summary: string | null;
  language: string | null;
  pageCount: number | null;
  pageLabel: PageLabel;
  outline: { title: string; pageStart: number; pageEnd: number }[];
  chapters: { id: string; title: string; factCount: number }[];
  /** Facts whose quote was found in the document. */
  facts: DocumentFact[];
  review: {
    /** Facts that could not be confirmed in the document. They stay out of the knowledge base. */
    unconfirmed: DocumentFact[];
    pages: { number: number; note: string }[];
  };
}

export interface DocumentPage {
  number: number;
  label: PageLabel;
  text: string;
  method: "native" | "ocr" | "repaired";
  issue: string | null;
}

/** Where a piece of knowledge comes from. */
export interface KnowledgeSource {
  factId: string;
  documentId: string;
  documentName: string;
  isPdf: boolean;
  page: number;
  pageLabel: PageLabel;
  statement: string;
  quote: string;
}

export interface KnowledgeConcept {
  id: string;
  name: string;
  /** Information from the student's documents, each with its sources. */
  statements: { id: string; kind: FactKind; text: string; sources: KnowledgeSource[] }[];
  conflicts: { id: string; description: string; sources: KnowledgeSource[] }[];
  /** Explanations the AI added, which are not in the documents. */
  additions: string[];
  /** What the documents do not say, or say unclearly. */
  missing: string[];
}

export interface KnowledgeChapter {
  /** Null for concepts that fit no curriculum chapter. */
  id: string | null;
  title: string;
  conceptCount: number;
  conflictCount: number;
}

/* ---------- Lessons ---------- */

/**
 * One piece of a lesson that can be bookmarked, highlighted and asked about.
 * `factIds` are the facts in the student's documents that it rests on. When the list is
 * empty the AI wrote it from its own knowledge, and the screen says so.
 */
export interface LessonBlock {
  id: string;
  text: string;
  factIds: string[];
}

export interface LessonVisual extends LessonBlock {
  /** steps: things that happen in order. parts: what one idea is made of. */
  kind: "steps" | "parts";
  items: { label: string; detail: string }[];
}

export interface LessonDistinction extends LessonBlock {
  first: string;
  second: string;
  rows: { aspect: string; first: string; second: string }[];
}

export interface LessonExamQuestion extends LessonBlock {
  /** What a full answer has to contain. */
  criteria: string[];
  answer: string;
}

export interface LessonQuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  factIds: string[];
}

/** The text of a lesson, as it is stored in `lesson_contents.content`. */
export interface LessonContent {
  version: 1;
  minutes: number;
  intro: LessonBlock | null;
  sections: { title: string; blocks: LessonBlock[] }[];
  visuals: LessonVisual[];
  simple: LessonBlock[];
  definitions: (LessonBlock & { term: string })[];
  examples: (LessonBlock & { title: string })[];
  /** `lessonId` is set when the other concept is taught in one of the student's lessons. */
  connections: (LessonBlock & { concept: string; lessonId: string | null })[];
  mistakes: (LessonBlock & { mistake: string })[];
  distinctions: LessonDistinction[];
  examQuestions: LessonExamQuestion[];
  keyPoints: LessonBlock[];
  quiz: LessonQuizQuestion[];
  conflicts: LessonBlock[];
  /** What the student's documents leave out about the topic. */
  gaps: string[];
}

export type LessonMarkKind = "bookmark" | "highlight";

export interface LessonMark {
  id: string;
  kind: LessonMarkKind;
  blockId: string;
  text: string;
}

export type LessonQuestionKind = "question" | "simpler" | "example";

export interface LessonAnswer {
  id: string;
  blockId: string;
  kind: LessonQuestionKind;
  question: string;
  answer: string;
  /** Empty when the answer rests only on the AI's own knowledge. */
  sources: KnowledgeSource[];
}

export interface LessonDetails {
  /** Whose lesson it is. What the device remembers about it is kept for each student apart. */
  studentId: string;
  lesson: Lesson;
  chapter: { id: string; title: string };
  next: { chapterId: string; lesson: Lesson } | null;
  /** Null until the lesson was written once. */
  content: LessonContent | null;
  /** When `content` was written. */
  writtenAt: string | null;
  /** New material arrived after the text was written, or some of it was deleted. */
  isOutdated: boolean;
  /** A text is waiting to be written or being written, also when an older one is shown. */
  isWriting: boolean;
  error: string | null;
  documentCount: number;
  /** The facts that the content refers to. Facts of deleted documents are missing. */
  sources: Record<string, KnowledgeSource>;
  marks: LessonMark[];
  answers: LessonAnswer[];
  lastBlockId: string | null;
}

/** Bookmarks and highlights of one lesson, for the page that lists all of them. */
export interface SavedLesson {
  chapterId: string;
  lessonId: string;
  title: string;
  marks: LessonMark[];
}

/* ---------- The tutor ---------- */

/** What the buttons above the message field ask for. */
export type TutorAction = "simpler" | "example" | "rephrase" | "exam" | "quiz" | "compare";

/**
 * - source: what the student's documents say, with source numbers in the text
 * - extra: an explanation or an example the tutor added, which is not in the documents
 * - missing: what the documents do not say about the question
 * - talk: a remark to the student without facts
 * - hint: help towards an answer that is not given away
 * - question: something for the student to answer
 */
export type TutorPartKind = "source" | "extra" | "missing" | "talk" | "hint" | "question";

export interface TutorPart {
  kind: TutorPartKind;
  /** Lines, "- " lists, tables, **bold** and source numbers such as [1]. */
  text: string;
}

/** What a source number in an answer points at. `places` is empty when the file was deleted. */
export interface TutorSource {
  number: number;
  places: KnowledgeSource[];
}

export interface TutorMessage {
  id: string;
  role: "student" | "tutor";
  text: string;
  /** Empty for the student's messages. */
  parts: TutorPart[];
  sources: TutorSource[];
  stopped: boolean;
}

export interface TutorConversation {
  id: string;
  title: string;
  updatedAt: string;
}

/** One line of a streamed answer. */
export type TutorEvent =
  | { type: "start"; conversation: TutorConversation }
  | { type: "found"; count: number }
  | { type: "part"; kind: TutorPartKind }
  | { type: "text"; text: string }
  | { type: "source"; source: TutorSource }
  /** The saved answer. It replaces what was streamed. */
  | { type: "done"; message: TutorMessage; conversation: TutorConversation }
  | { type: "error"; code: string; message: string };
