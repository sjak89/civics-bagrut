import { randomUUID } from "node:crypto";

import { israelDate } from "../src/lib/study-days";
import { admin } from "./support";

const DAY = 86_400_000;
const daysAgo = (days: number, minutes = 0) =>
  new Date(Date.now() - days * DAY + minutes * 60_000).toISOString();

async function insert(table: string, rows: object | object[]) {
  const { error } = await admin.from(table).insert(rows);
  if (error) throw new Error(`${table}: ${error.message}`);
}

interface Answered {
  topic: string;
  chapter: string;
  type?: "multiple-choice" | "open";
  difficulty?: 1 | 2 | 3;
  /** One question for each score, or the same question again. */
  scores: number[];
  isSameQuestion?: boolean;
  dimensions?: Record<string, number>;
}

/** Saves a finished round, the way the server does after it graded the answers. */
export async function addRound(userId: string, days: number, items: Answered[]) {
  const session = randomUUID();
  const answers = items.flatMap((item) => {
    const same = randomUUID();
    return item.scores.map((score) => ({
      ...item,
      score,
      id: item.isSameQuestion ? same : randomUUID(),
    }));
  });
  const unique = [...new Map(answers.map((item) => [item.id, item])).values()];
  await insert(
    "practice_questions",
    unique.map(({ id, topic, chapter, type = "multiple-choice", difficulty = 2 }) => ({
      id,
      owner_id: userId,
      chapter_id: chapter,
      question_type: type,
      difficulty,
      topic,
      prompt: `מה נכון לגבי ${topic}?`,
      options: type === "open" ? null : ["תשובה נכונה", "מסיח ראשון"],
      correct_index: type === "open" ? null : 0,
      explanation: type === "open" ? null : "הסבר",
      rubric: type === "open" ? [{ text: "רכיב", points: 10 }] : null,
      model_answer: type === "open" ? "תשובה" : null,
    })),
  );
  await insert("practice_sessions", {
    id: session,
    user_id: userId,
    mode: "mixed",
    total_items: answers.length,
    created_at: daysAgo(days),
  });
  await insert(
    "student_answers",
    answers.map((item, position) => ({
      user_id: userId,
      session_id: session,
      position,
      question_id: item.id,
      status: "graded",
      score: item.score,
      is_correct: item.score >= 70,
      answer_text: "תשובה",
      feedback: item.dimensions ? { dimensions: item.dimensions } : null,
      created_at: daysAgo(days, position),
    })),
  );
  return session;
}

export async function addStudyTime(userId: string, minutes: Record<number, number>) {
  const { error } = await admin.from("study_statistics").upsert(
    Object.entries(minutes).map(([days, value]) => ({
      user_id: userId,
      study_date: israelDate(new Date(Date.now() - Number(days) * DAY)),
      study_seconds: value * 60,
    })),
  );
  if (error) throw error;
}

export async function addOralExam(userId: string, days: number, score: number) {
  const id = randomUUID();
  await insert("oral_examinations", {
    id,
    user_id: userId,
    mode: "short",
    status: "completed",
    duration_minutes: 7,
    started_at: daysAgo(days),
    ended_at: daysAgo(days, 6),
  });
  await insert("examination_reports", {
    examination_id: id,
    user_id: userId,
    overall_score: score,
  });
  return id;
}

export async function addWrittenExam(userId: string, days: number, grade: number) {
  const id = randomUUID();
  await insert("written_exams", {
    id,
    user_id: userId,
    title: "בחינה קצרה",
    status: "graded",
    settings: {},
    parts: [],
    started_at: daysAgo(days),
    submitted_at: daysAgo(days, 50),
    graded_at: daysAgo(days, 51),
    grade,
  });
  return id;
}

/** Ten weeks of a student who gets better, with one weak topic and one that is only half known. */
export async function addHistory(userId: string) {
  const chapter = "human-rights";
  for (const [index, score] of [35, 45, 55, 50, 65, 70, 80, 90].entries()) {
    await addRound(userId, 65 - index * 7, [
      { topic: "הזכות לפרטיות", chapter, scores: [score, Math.min(100, score + 10)] },
      { topic: "עקרון הכרעת הרוב", chapter: "democracy", scores: [score + 5] },
    ]);
  }
  await addRound(userId, 9, [
    {
      topic: "עקרון שלטון החוק",
      chapter: "rule-of-law",
      scores: [0, 0, 100],
      isSameQuestion: true,
    },
    { topic: "עקרון שלטון החוק", chapter: "rule-of-law", scores: [0, 0], isSameQuestion: true },
    { topic: "פלורליזם", chapter: "democracy", difficulty: 1, scores: [100, 100] },
    {
      topic: "פלורליזם",
      chapter: "democracy",
      type: "open",
      difficulty: 3,
      scores: [60, 60],
      dimensions: { knowledge: 90, application: 30 },
    },
    { topic: "ריבונות", chapter: "nation-state", scores: [100, 100, 90] },
    { topic: "אזרחות", chapter: "nation-state", scores: [0] },
  ]);
  await addStudyTime(userId, {
    ...Object.fromEntries([65, 58, 51, 44, 37, 30, 23, 16].map((days, i) => [days, 20 + i * 5])),
    9: 40,
    3: 25,
    2: 35,
    1: 30,
  });
  for (const [days, score] of [
    [50, 48],
    [30, 61],
    [8, 74],
  ]) {
    await addOralExam(userId, days, score);
  }
  await addWrittenExam(userId, 40, 57);
  await addWrittenExam(userId, 12, 71);
}
