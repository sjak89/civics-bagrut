/**
 * What the two films say. Each step is one recording, and each line of `say` is one caption.
 * The taps come from Apple's and Google's guides, as of December 2026:
 * - iPhone: the button beside the address is three lines in iOS 27 and three dots in iOS 26. Both
 *   lead to Share. "Add to Home Screen" may hide behind "More" in the share sheet.
 * - Android: https://support.google.com/chrome/answer/9658361?hl=iw&co=GENIE.Platform%3DAndroid.
 *   Older versions of Chrome call the same item "Add to Home screen".
 */
const intro = (phone) => ({
  scene: "intro",
  title: `האפליקציה ב${phone}`,
  say: [`רוצים את אזרחות בגרות כאפליקציה ב${phone}?`, "זה לוקח פחות מדקה. בואו נעשה את זה ביחד."],
});
const end = {
  scene: "home",
  title: "זהו, היא במסך הבית!",
  say: ["זהו! האפליקציה מחכה לכם במסך הבית.", "אולי צריך להתחבר שוב פעם אחת. בהצלחה בבגרות!"],
};

export const films = {
  iphone: [
    intro("אייפון"),
    {
      scene: "safari",
      title: "לוחצים ליד כתובת האתר",
      say: [
        "שלב ראשון. פותחים את האתר בספארי.",
        "לוחצים על הכפתור שליד כתובת האתר: שלושה פסים, או שלוש נקודות.",
      ],
    },
    {
      scene: "share",
      title: "לוחצים על שיתוף",
      say: ["שלב שני. בתפריט שנפתח, לוחצים על שיתוף."],
    },
    {
      scene: "add",
      title: "בוחרים הוספה למסך הבית",
      say: [
        "שלב שלישי. בוחרים: הוספה למסך הבית.",
        "לא רואים את זה? גוללים למטה, או לוחצים על עוד.",
      ],
    },
    {
      scene: "confirm",
      title: "לוחצים על הוספה",
      say: ["שלב רביעי, ואחרון. לוחצים על הוספה."],
    },
    end,
  ],
  android: [
    intro("אנדרואיד"),
    {
      scene: "chrome",
      title: "לוחצים על שלוש הנקודות",
      say: ["שלב ראשון. פותחים את האתר בכרום.", "לוחצים על שלוש הנקודות למעלה, ליד כתובת האתר."],
    },
    {
      scene: "menu",
      title: "בוחרים התקנה",
      say: [
        "שלב שני. בתפריט בוחרים: התקנה ויצירת קיצור דרך.",
        "בטלפונים מסוימים כתוב: הוספה למסך הבית.",
      ],
    },
    {
      scene: "install",
      title: "לוחצים על התקנה",
      say: ["שלב שלישי, ואחרון. לוחצים על התקנה, ומחכים כמה שניות."],
    },
    end,
  ],
};
