import type { ChatMessage } from "@/types/domain";

/* SAMPLE DATA. A scripted conversation that shows the design; no model wrote it. */
export const sampleConversation: ChatMessage[] = [
  {
    id: "s1",
    role: "student",
    sample: true,
    text: "מה ההבדל בין פלורליזם לסובלנות? המושגים נראים לי דומים.",
  },
  {
    id: "s2",
    role: "tutor",
    sample: true,
    text: "ההבדל הוא במה שכל מושג מתאר.\n\nפלורליזם מתאר את החברה: יש בה קבוצות שונות, ולכולן זכות להתארגן ולפעול.\n\nסובלנות מתארת יחס: הנכונות לכבד דעה או התנהגות שאינן מקובלות עליי.\n\nרוצה לנסות? קבוצת תושבים מקימה עמותה כדי לקדם את התרבות שלה. איזה מהמושגים מתאים יותר?",
  },
  {
    id: "s3",
    role: "student",
    sample: true,
    text: "פלורליזם, כי הם מתארגנים כדי לקדם את המטרות שלהם.",
  },
  {
    id: "s4",
    role: "tutor",
    sample: true,
    text: "נכון. זיהית את מילת המפתח: התארגנות. בתשובה בבחינה כדאי להציג קודם את המושג, ורק אחר כך לקשר אותו למקרה.",
  },
];

export const suggestedQuestions = [
  "מה ההבדל בין הפליה להבחנה מוצדקת?",
  "איך כותבים תשובת טיעון?",
  "מהי עריצות הרוב?",
  "תרגול קצר על הפרדת רשויות",
];
