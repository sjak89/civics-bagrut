import type { ExamDimension, OralExamMode, OralExamSkill } from "@/types/domain";

export interface OralExamModeConfig {
  id: OralExamMode;
  title: string;
  length: string;
  description: string;
  /** The examination ends at this time, even in the middle. */
  maxMinutes: number;
  /** Questions with a score. The clock may end the examination before all were asked. */
  questions: number;
  /** Chosen questions. The ones above `questions` let the examiner change the level. */
  prepared: number;
  followUps: number;
}

export const oralExamModes: Record<OralExamMode, OralExamModeConfig> = {
  short: {
    id: "short",
    title: "בחינה קצרה",
    length: "5–7 דקות",
    description: "שש שאלות, אחת מכל סוג. מתאימה לחימום.",
    maxMinutes: 7,
    questions: 6,
    prepared: 10,
    followUps: 1,
  },
  standard: {
    id: "standard",
    title: "בחינה רגילה",
    length: "15–20 דקות",
    description: "כעשר שאלות, מההגדרות ועד ליישום.",
    maxMinutes: 20,
    questions: 11,
    prepared: 18,
    followUps: 1,
  },
  full: {
    id: "full",
    title: "בחינה מלאה",
    length: "30–40 דקות",
    description: "כעשרים שאלות מכל נושאי הבחינה.",
    maxMinutes: 40,
    questions: 20,
    prepared: 30,
    followUps: 1,
  },
};

export const skillLabels: Record<OralExamSkill, string> = {
  intro: "שאלת פתיחה",
  definition: "הגדרה",
  concept: "הבנת מושג",
  example: "דוגמה",
  comparison: "השוואה",
  scenario: "מקרה מהחיים",
  application: "יישום",
};

export const dimensionLabels: Record<ExamDimension, string> = {
  knowledge: "ידע",
  understanding: "הבנה",
  accuracy: "דיוק",
  terminology: "שימוש במושגים",
  application: "יישום",
  completeness: "שלמות התשובה",
  clarity: "בהירות",
};

/** What the examiner writes first when the student types. The live examiner says it freely. */
export const writtenOpening = (mode: OralExamMode, question: string) =>
  `שלום וברוכים הבאים לבחינה באזרחות. זו בחינת תרגול ולא בחינה רשמית, והיא נמשכת עד ${oralExamModes[mode].maxMinutes} דקות. אשאל שאלות מבחינות בגרות קודמות ואמשיך הלאה בלי לומר אם התשובה נכונה. אפשר לקחת זמן לחשוב, ובסוף יוצג דוח מפורט. השאלה הראשונה:\n${question}`;
