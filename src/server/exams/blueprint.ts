import type { ExamSettings } from "@/features/simulator/schemas";
import type { WrittenExamPart } from "@/types/domain";

/**
 * The structure of an exam: parts, points, choice and time. It is fixed here and not left to
 * the AI, so that every exam adds up to 100 points.
 *
 * The full exam follows questionnaire 34271, which has no question about the elective cluster.
 * Its parts have 18, 22, 32 and 28 points, as in the ministry's answer rules for 2027. Those
 * rules do not state a duration: the 150 minutes come from questionnaire 34281. The split of
 * points inside an answer follows the ministry's answer key of winter 2026, except for the
 * argument question, where the key is not detailed enough and the split is ours.
 */

export type SlotKind = "closed" | "event" | "concept" | "text" | "argument";

/** A place in the exam that needs a question. */
export interface ExamSlot {
  part: number;
  group: number;
  kind: SlotKind;
  points: number;
  difficulty: 1 | 2 | 3;
}

export interface ExamBlueprint {
  title: string;
  /** Null for an exam without a time limit. */
  minutes: number | null;
  parts: WrittenExamPart[];
  slots: ExamSlot[];
}

interface GroupPlan {
  kind: SlotKind;
  required: number;
  offered: number;
  points: number;
}
interface PartPlan {
  title: string;
  instructions: string;
  groups: GroupPlan[];
}

const EVENT_STEPS = "בכל תשובה ציינו והציגו את המושג, צטטו מהקטע והסבירו את הקשר.";
const ARGUMENT_STEPS =
  "בשאלת הטיעון כתבו טענה ברורה, נימוק לעמדתכם ונימוק לעמדה המנוגדת, בעזרת מושגים מהאזרחות.";

const FULL: PartPlan[] = [
  {
    title: "פרק ראשון",
    instructions: `ענו על שתיים מהשאלות. ${EVENT_STEPS}`,
    groups: [{ kind: "event", required: 2, offered: 3, points: 9 }],
  },
  {
    title: "פרק שני",
    instructions: "ענו על שתיים מהשאלות. בכל תשובה כתבו לפחות שניים או שלושה משפטים.",
    groups: [{ kind: "concept", required: 2, offered: 5, points: 11 }],
  },
  {
    title: "פרק שלישי",
    instructions:
      "קראו את הקטע וענו על שתיים מהשאלות. את המושג הציגו לפי מה שלמדתם, ואת ההמשך כתבו לפי הקטע.",
    groups: [{ kind: "text", required: 2, offered: 3, points: 16 }],
  },
  {
    title: "פרק רביעי",
    instructions: `ענו על אחת משאלות האירוע ועל אחת משאלות הטיעון. ${ARGUMENT_STEPS}`,
    groups: [
      { kind: "event", required: 1, offered: 2, points: 14 },
      { kind: "argument", required: 1, offered: 2, points: 14 },
    ],
  },
];

const FULL_MIXED: PartPlan[] = FULL.map((part, index) =>
  index === 1
    ? {
        ...part,
        instructions: "ענו על כל השאלות הסגורות ועל אחת משאלות המושגים.",
        groups: [
          { kind: "closed", required: 4, offered: 4, points: 3 },
          { kind: "concept", required: 1, offered: 2, points: 10 },
        ],
      }
    : part,
);

const SHORT_END: PartPlan[] = [
  {
    title: "ניתוח אירוע",
    instructions: `ענו על שתי השאלות. ${EVENT_STEPS}`,
    groups: [{ kind: "event", required: 2, offered: 2, points: 20 }],
  },
  {
    title: "טיעון",
    instructions: `ענו על אחת מהשאלות. ${ARGUMENT_STEPS}`,
    groups: [{ kind: "argument", required: 1, offered: 2, points: 30 }],
  },
];
const SHORT: PartPlan[] = [
  {
    title: "מושגים",
    instructions: "ענו על שתיים מהשאלות, בשניים או שלושה משפטים לפחות.",
    groups: [{ kind: "concept", required: 2, offered: 3, points: 15 }],
  },
  ...SHORT_END,
];
const SHORT_MIXED: PartPlan[] = [
  {
    title: "שאלות סגורות",
    instructions: "ענו על כל השאלות.",
    groups: [{ kind: "closed", required: 5, offered: 5, points: 6 }],
  },
  ...SHORT_END,
];

const PLANS = {
  full: { open: { parts: FULL, minutes: 150 }, mixed: { parts: FULL_MIXED, minutes: 135 } },
  short: { open: { parts: SHORT, minutes: 60 }, mixed: { parts: SHORT_MIXED, minutes: 50 } },
} as const;

const LEVELS = { easy: [1], medium: [2], hard: [3], varied: [2, 1, 3] } as const;

export function planExam(settings: ExamSettings, chapterTitles: string[]): ExamBlueprint {
  const plan = PLANS[settings.format][settings.style];
  const levels = LEVELS[settings.difficulty];
  const slots = plan.parts.flatMap((part, partIndex) =>
    part.groups.flatMap((group, groupIndex) =>
      Array.from({ length: group.offered }, (_, index) => ({
        part: partIndex,
        group: groupIndex,
        kind: group.kind,
        points: group.points,
        difficulty: levels[index % levels.length],
      })),
    ),
  );
  const name = settings.format === "full" ? "בחינה מלאה" : "בחינה קצרה";
  const scope =
    chapterTitles.length === 0
      ? "כל החומר"
      : chapterTitles.length <= 2
        ? chapterTitles.join(" · ")
        : `${chapterTitles.length} נושאים`;
  const stretch = settings.timing === "extended" ? 1.25 : 1;
  return {
    title: `${name}: ${scope}`.slice(0, 200),
    minutes: settings.timing === "none" ? null : Math.ceil(plan.minutes * stretch),
    parts: plan.parts.map((part) => ({
      title: part.title,
      instructions: part.instructions,
      points: part.groups.reduce((sum, group) => sum + group.required * group.points, 0),
      groups: part.groups.map(({ required, points }) => ({ required, points })),
    })),
    slots,
  };
}
