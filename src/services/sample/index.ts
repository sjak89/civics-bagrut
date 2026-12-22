import type { Services } from "../contracts";
import { mockExam, oralExam } from "./exams";
import { chapters, notifications, statistics } from "./learning";
import { sampleDocuments } from "./materials";
import { flashcards, multipleChoice, openQuestions } from "./practice";
import { sampleConversation, suggestedQuestions } from "./tutor";
import { chapterProgress, nextLessonOf } from "@/lib/progress";
import { routes } from "@/config/navigation";

const CURRENT_CHAPTER_ID = "human-rights";

function currentChapter() {
  return chapters.find((chapter) => chapter.id === CURRENT_CHAPTER_ID)!;
}

/** In-memory implementation. Every number is derived from the data in this folder. */
export const sampleServices: Services = {
  learning: {
    async getChapters() {
      return chapters;
    },
    async getChapter(id) {
      return chapters.find((chapter) => chapter.id === id) ?? null;
    },
    async getSummary() {
      const totals = chapters.map(chapterProgress);
      const lessonsCompleted = totals.reduce((sum, item) => sum + item.completed, 0);
      const lessonsTotal = totals.reduce((sum, item) => sum + item.total, 0);
      const graded = chapters.flatMap((chapter) =>
        chapter.mastery === null ? [] : [chapter.mastery],
      );
      return {
        lessonsCompleted,
        lessonsTotal,
        overallProgress: Math.round((lessonsCompleted / lessonsTotal) * 100),
        averageGrade: Math.round(graded.reduce((sum, grade) => sum + grade, 0) / graded.length),
        studyMinutesThisWeek: statistics.week.reduce((sum, day) => sum + day.minutes, 0),
        streakDays: 6,
      };
    },
    async getNextLesson() {
      const chapter = currentChapter();
      return { chapterId: chapter.id, chapterTitle: chapter.title, lesson: nextLessonOf(chapter) };
    },
    async getTodayPlan() {
      const chapter = currentChapter();
      const lesson = nextLessonOf(chapter);
      return [
        {
          id: "lesson",
          kind: "lesson",
          title: lesson.title,
          minutes: lesson.minutes,
          href: routes.chapter(chapter.id),
        },
        {
          id: "practice",
          kind: "practice",
          title: "תרגול שאלות סגורות",
          minutes: 10,
          href: routes.practiceMode("multiple-choice"),
        },
        {
          id: "flashcards",
          kind: "flashcards",
          title: "חזרה על מושגים בכרטיסיות",
          minutes: 5,
          href: routes.practiceMode("flashcards"),
        },
      ];
    },
    async getWeakTopics() {
      return chapters
        .flatMap((chapter) =>
          chapter.mastery === null
            ? []
            : [{ chapterId: chapter.id, title: chapter.title, mastery: chapter.mastery }],
        )
        .sort((a, b) => a.mastery - b.mastery)
        .slice(0, 3);
    },
    async getStatistics() {
      return statistics;
    },
    async getNotifications() {
      return notifications;
    },
  },
  practice: {
    async getItems(mode) {
      switch (mode) {
        case "multiple-choice":
          return multipleChoice;
        case "open":
          return openQuestions;
        case "flashcards":
          return flashcards;
        case "mixed":
          return [
            multipleChoice[0],
            flashcards[1],
            multipleChoice[3],
            openQuestions[0],
            flashcards[4],
            multipleChoice[4],
          ];
      }
    },
  },
  exams: {
    async getMockExam() {
      return mockExam;
    },
    async getOralExam() {
      return oralExam;
    },
  },
  materials: {
    async getDocuments() {
      return sampleDocuments;
    },
  },
  tutor: {
    async getSampleConversation() {
      return sampleConversation;
    },
    async getSuggestedQuestions() {
      return suggestedQuestions;
    },
  },
};
