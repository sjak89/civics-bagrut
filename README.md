# אזרחות בגרות

פלטפורמת הכנה לבגרות באזרחות, בעברית ומימין לשמאל. זהו שלב 1: תשתית הממשק ומערכת העיצוב. אין עדיין שרת, חשבונות, בינה מלאכותית או קול.

## הרצה

```bash
npm install
npm run dev          # http://localhost:3000
```

| פקודה | מה היא עושה |
| --- | --- |
| `npm run build` ואז `npm start` | בנייה והרצה של גרסת הייצור |
| `npm run typecheck` | בדיקת TypeScript |
| `npm run lint` | ESLint |
| `npm run test:e2e` | בדיקות דפדפן מול גרסת הייצור (צריך `npm run build` קודם, ובפעם הראשונה `npx playwright install chromium`) |

## מבנה הקוד

```
src/
  app/            נתיבים בלבד. כל עמוד טוען נתונים ומרכיב רכיבים
  features/       רכיבים לפי תחום: dashboard, learn, practice, tutor, oral-exam, simulator, materials, statistics, settings
  components/
    ui/           רכיבי בסיס בסגנון shadcn/ui על Radix
    shared/       רכיבים משותפים לכמה תחומים
    charts/       טבעת התקדמות, גרף עמודות וגרף קו
    layout/       סרגל צד, כותרת עליונה, ניווט תחתון
  services/       contracts.ts מגדיר את הממשקים, sample/ מממש אותם בנתוני דוגמה
  config/         ניווט, פרטי האתר ודגלי יכולות
  types/          מודל הנתונים
  lib/, hooks/    פונקציות עזר
```

## נתוני דוגמה וחיבור שירותים

עמודים מקבלים נתונים רק דרך `services` (`src/services/index.ts`). כדי לחבר שירות אמיתי:

1. **Supabase**: לממש את `Services` מתוך `contracts.ts` ולהחליף את `sampleServices` בקובץ `index.ts`.
2. **OpenAI**: לממש את `TutorGateway` בצד השרת ולחבר אותו ב־`send` שבקובץ `tutor-chat.tsx`.
3. **עיבוד מסמכים**: לממש את `DocumentProcessor` ולחבר אותו ב־`addFiles` שבקובץ `materials-library.tsx`.
4. **קול**: לממש את `SpeechGateway` ולחבר אותו ב־`toggleRecording` שבקובץ `oral-exam-room.tsx`.

אחרי שהשירות עובד, מדליקים את הדגל שלו ב־`src/config/capabilities.ts` ומסירים את הודעות ההדגמה המתאימות.

רשימת הנושאים מבוססת על מיקוד משרד החינוך לשאלון 34281 (תשפ״ז), ומבנה הסימולציה על שאלון קיץ תשפ״ו. השיעורים, השאלות, הציונים וההתקדמות נכתבו לדוגמה.

## כללי עיצוב

- כל הצבעים, הפינות והצללים מוגדרים ב־`src/app/globals.css`.
- כחול ללמידה ולפעולות, סגול רק ליכולות AI, כחול כהה לטקסט ולאזור המרכזי בדף הבית.
- משתמשים במאפיינים לוגיים (`ms`, `pe`, `start`, `end`) ולא ב־`left` ו־`right`.
- גרף קו לאורך זמן מוצג משמאל לימין, כדי שעלייה תיראה כעלייה.
- אזורי מגע בגובה 40px לפחות, ושדות טקסט ב־16px כדי למנוע זום באייפון.
