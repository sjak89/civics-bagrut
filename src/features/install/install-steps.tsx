import { Download, EllipsisVertical, Menu, Share, SquarePlus } from "lucide-react";

import type { Phone } from "./use-install-state";

const icon = "mx-0.5 inline size-5 align-text-bottom text-primary";

/** The same steps as in the film, for reading. */
export function InstallSteps({ phone }: { phone: Phone }) {
  return (
    <ol className="list-decimal space-y-2 ps-5 leading-relaxed marker:font-semibold marker:text-primary">
      {phone === "iphone" ? (
        <>
          <li>
            פותחים את האתר ב־Safari, ולוחצים על הכפתור שליד הכתובת:{" "}
            <Menu className={icon} aria-label="שלושה פסים" /> או שלוש נקודות.
          </li>
          <li>
            לוחצים על <Share className={icon} aria-hidden /> שיתוף.
          </li>
          <li>
            בוחרים <SquarePlus className={icon} aria-hidden /> הוספה למסך הבית. לא רואים? גוללים
            למטה או לוחצים על ״עוד״.
          </li>
          <li>לוחצים על הוספה.</li>
        </>
      ) : (
        <>
          <li>
            פותחים את האתר ב־Chrome, ולוחצים על{" "}
            <EllipsisVertical className={icon} aria-label="שלוש הנקודות" /> ליד הכתובת.
          </li>
          <li>
            בוחרים <Download className={icon} aria-hidden /> ״התקנה ויצירת קיצור דרך״, או ״הוספה
            למסך הבית״.
          </li>
          <li>לוחצים על התקנה.</li>
        </>
      )}
    </ol>
  );
}
