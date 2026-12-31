import { type ComponentType, lazy, type LazyExoticComponent } from "react";

import type { Bank } from "./bank";

export interface GameProps {
  bank: Bank;
  run: Run;
}

/** What a game tells the frame around it: the points, the hearts, the question and the end. */
export interface Run {
  /** The question that is asked now, or null while nothing is asked. */
  ask(question: string | null): void;
  /** A right answer. The points grow with the answers that were right in a row. Returns them. */
  right(points?: number): number;
  /** A mistake. `lesson` is shown at once, unless the game shows it, and again at the end. */
  wrong(lesson?: Lesson, isShown?: boolean): void;
  /** Something to read at the end, without a mistake. */
  note(lesson: Lesson): void;
  /** Points without a question, such as coins. */
  bonus(points: number): void;
  /** Between 0 and 1. How far the game is, for the bar at the top. */
  progress(share: number): void;
  over(): void;
  readonly streak: number;
  readonly isOver: boolean;
}

export interface Lesson {
  question: string;
  answer: string;
  why?: string;
}

export interface GameInfo {
  title: string;
  /** One sentence that makes a student want to play. */
  invite: string;
  /** What to do, shown before the game starts. */
  how: string[];
  art: string;
  back: string;
  hue: number;
  /** How many mistakes end the game. Zero: it ends only when it is finished. */
  hearts: number;
  /** Seconds, for a game against the clock. */
  seconds?: number;
  /**
   * Where a mistake is explained: under the question, unless the field is there. "question" is for
   * a game that goes on asking the same. The explanation, which has the question too, covers it.
   */
  lessonAt?: "bottom" | "question";
  /** Points for one, two and three stars. */
  stars: [number, number, number];
  /** Loaded when the game is opened. */
  Game: LazyExoticComponent<ComponentType<GameProps>>;
}

export const GAMES = {
  snake: {
    title: "נחש רעב",
    invite: "הנחש אוכל רק תשובות נכונות. לא לבלבל לו את הבטן.",
    how: ["מחליקים עם האצבע כדי לפנות", "אוכלים את הפרי בצבע של התשובה הנכונה", "לא נתקעים בזנב"],
    art: "game/snake",
    back: "democracy",
    hue: 142,
    hearts: 3,
    stars: [300, 800, 1400],
    lessonAt: "question",
    Game: lazy(() => import("./snake")),
  },
  runner: {
    title: "רצים לכנסת",
    invite: "בחרו מסלול, אספו מטבעות, ורוצו דרך השער עם התשובה.",
    how: [
      "מחליקים ימינה ושמאלה כדי להחליף מסלול",
      "מחליקים למעלה כדי לקפוץ",
      "עוברים בשער של התשובה הנכונה",
    ],
    art: "game/runner",
    back: "road",
    hue: 210,
    hearts: 3,
    stars: [400, 1000, 1800],
    Game: lazy(() => import("./runner")),
  },
  hoopoe: {
    title: "הדוכיפת המעופפת",
    invite: "הציפור הלאומית טסה בין עמודי הכנסת. רק פתח אחד נכון.",
    how: ["כל נגיעה היא נפנוף כנף", "טסים דרך הפתח עם התשובה הנכונה", "לא נוגעים בעמודים"],
    art: "game/hoopoe",
    back: "hills",
    hue: 200,
    hearts: 3,
    stars: [300, 800, 1300],
    lessonAt: "bottom",
    Game: lazy(() => import("./hoopoe")),
  },
  balloons: {
    title: "פיצוץ של בלונים",
    invite: "הבלונים עולים. פוצצו רק את מה ששייך לנושא.",
    how: ["קוראים מה מחפשים", "נוגעים בכל בלון ששייך", "בלון לא נכון עולה בלב"],
    art: "game/balloons",
    back: "hills",
    hue: 340,
    hearts: 3,
    stars: [400, 1000, 1700],
    Game: lazy(() => import("./balloons")),
  },
  slice: {
    title: "חותכים מושגים",
    invite: "החליקו וחתכו את כל מה ששייך. מפצצות להתרחק.",
    how: ["מחליקים עם האצבע דרך המושגים ששייכים", "לא חותכים מה שלא שייך", "לא נוגעים בפצצה"],
    art: "game/bomb",
    back: "wood",
    hue: 24,
    hearts: 3,
    stars: [500, 1200, 2000],
    Game: lazy(() => import("./slice")),
  },
  ballot: {
    title: "תופסים בקלפי",
    invite: "פתקים יורדים מהשמיים. תפסו בקלפי רק את הנכונים.",
    how: ["גוררים את הקלפי ימינה ושמאלה", "תופסים את הפתקים ששייכים", "נותנים לאחרים ליפול"],
    art: "obj/vote",
    back: "square",
    hue: 262,
    hearts: 3,
    stars: [400, 1000, 1700],
    Game: lazy(() => import("./ballot")),
  },
  penalty: {
    title: "פנדל אזרחי",
    invite: "ארבע פינות, ארבע תשובות. בועטים לנכונה, והשוער טועה.",
    how: ["קוראים את השאלה", "מחליקים את הכדור אל התשובה הנכונה", "טעות? השוער תופס"],
    art: "game/football",
    back: "stadium",
    hue: 150,
    hearts: 0,
    stars: [400, 800, 1200],
    Game: lazy(() => import("./penalty")),
  },
  gavel: {
    title: "הפטיש של השופטת",
    invite: "קופצים לכם טיעונים. דפקו בפטיש רק על השקרים.",
    how: ["קוראים את המשפט שעל השלט", "נוגעים רק במה שלא נכון", "נכון? נותנים לו לרדת"],
    art: "obj/gavel",
    back: "court",
    hue: 20,
    hearts: 3,
    stars: [400, 1000, 1600],
    Game: lazy(() => import("./gavel")),
  },
  swipe: {
    title: "נכון או לא נכון",
    invite: "ימינה נכון, שמאלה לא נכון. כמה תספיקו בדקה?",
    how: ["מחליקים את הכרטיס ימינה אם זה נכון", "שמאלה אם זה לא נכון", "יש לכם 60 שניות"],
    art: "obj/yes",
    back: "human-rights",
    hue: 160,
    hearts: 0,
    seconds: 60,
    stars: [600, 1500, 2600],
    Game: lazy(() => import("./swipe")),
  },
  memory: {
    title: "זוגות",
    invite: "הפכו קלפים וחברו כל מושג למשמעות שלו.",
    how: ["הופכים שני קלפים", "מושג והמשמעות שלו הם זוג", "כמה שפחות ניסיונות"],
    art: "game/cards",
    back: "elective",
    hue: 280,
    hearts: 0,
    stars: [300, 600, 850],
    Game: lazy(() => import("./memory")),
  },
  order: {
    title: "ציר הזמן",
    invite: "מה קרה קודם? בנו את ציר הזמן בלי לטעות.",
    how: ["מופיע אירוע חדש", "נוגעים במקום הנכון שלו על הציר", "ככל שהציר גדל, זה נהיה קשה"],
    art: "obj/time",
    back: "independence",
    hue: 252,
    hearts: 3,
    stars: [300, 700, 1100],
    Game: lazy(() => import("./order")),
  },
  riddle: {
    title: "מי אני?",
    invite: "ארבעה רמזים. ככל שתזהו מוקדם יותר, תקבלו יותר נקודות.",
    how: ["קוראים את הרמז הראשון", "יודעים? בוחרים מיד. לא? מבקשים עוד רמז", "כל רמז עולה בנקודות"],
    art: "obj/question",
    back: "defensive-democracy",
    hue: 300,
    hearts: 3,
    stars: [400, 900, 1400],
    Game: lazy(() => import("./riddle")),
  },
  detective: {
    title: "בלש המילים",
    invite: "בכל משפט מסתתרת מילה אחת לא נכונה. תפסו אותה.",
    how: ["קוראים את המשפט", "נוגעים במילה השגויה", "בוחרים מה צריך לבוא במקומה"],
    art: "game/magnifier",
    back: "judiciary",
    hue: 200,
    hearts: 5,
    stars: [400, 900, 1400],
    Game: lazy(() => import("./detective")),
  },
  groups: {
    title: "ארבע קבוצות",
    invite: "16 מילים, 4 קבוצות נסתרות. משחק לראש.",
    how: ["בוחרים ארבע מילים שקשורות זו לזו", "לוחצים על בדיקה", "יש ארבע טעויות"],
    art: "game/puzzle",
    back: "minorities",
    hue: 40,
    hearts: 4,
    stars: [200, 500, 800],
    Game: lazy(() => import("./groups")),
  },
  letters: {
    title: "מילה באזרחות",
    invite: "שישה ניסיונות לגלות את המילה. ירוק, צהוב, וקדימה.",
    how: [
      "מנחשים מילה באורך הנכון",
      "ירוק: האות במקום. צהוב: האות במילה, במקום אחר",
      "יש רמז למעלה",
    ],
    art: "game/letters",
    back: "constitutional",
    hue: 320,
    hearts: 0,
    stars: [200, 500, 800],
    Game: lazy(() => import("./letters")),
  },
  draw: {
    title: "ציירו לי מושג",
    invite: "מציירים מושג מהבגרות, והשופט החכם אומר כמה התקרבתם.",
    how: ["מקבלים מושג", "מציירים אותו עם האצבע, גם קשקוש זה בסדר", "מגלים כמה הציור קרוב"],
    art: "game/pencil",
    back: "nation-state",
    hue: 330,
    hearts: 0,
    stars: [40, 65, 85],
    Game: lazy(() => import("./draw")),
  },
  tower: {
    title: "מגדל הידע",
    invite: "כל תשובה נכונה היא קומה. הניחו אותה ישר, שלא ייפול.",
    how: ["עונים נכון ומקבלים קומה", "נוגעים כדי להפיל אותה במקום", "קומה עקומה נחתכת"],
    art: "game/tower",
    back: "hills",
    hue: 220,
    hearts: 3,
    stars: [400, 900, 1500],
    lessonAt: "bottom",
    Game: lazy(() => import("./tower")),
  },
} satisfies Record<string, GameInfo>;

export type GameId = keyof typeof GAMES;
export const GAME_IDS = Object.keys(GAMES) as GameId[];
