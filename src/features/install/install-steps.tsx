import { Share, SquarePlus } from "lucide-react";

const icon = "mx-0.5 inline size-5 align-text-bottom text-primary";

/** How to put the app on the home screen of an iPhone. Safari has no button for it. */
export function InstallSteps() {
  return (
    <ol className="list-decimal space-y-2 ps-5 leading-relaxed marker:font-semibold marker:text-primary">
      <li>פותחים את האתר ב־Safari.</li>
      <li>
        לוחצים על <Share className={icon} aria-hidden /> שיתוף. אם הכפתור לא מופיע, פותחים קודם את
        התפריט שליד כתובת האתר.
      </li>
      <li>
        גוללים למטה ובוחרים <SquarePlus className={icon} aria-hidden /> הוספה למסך הבית.
      </li>
      <li>אם מופיע מתג לפתיחה כיישום, משאירים אותו דלוק, ולוחצים על הוספה.</li>
      <li>פותחים מהסמל החדש. ייתכן שצריך להתחבר שוב פעם אחת.</li>
    </ol>
  );
}
