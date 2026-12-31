/** A film of somebody else, shown in the player of YouTube itself. */
export interface OutsideVideo {
  /** The id on YouTube. */
  id: string;
  /** What it is about, in our words. */
  title: string;
  channel: string;
  chapterId: string;
  art: string;
}

/**
 * Only of public bodies and of makers of school material, and none of a party or a lobby. The
 * owners allow showing them on other sites (checked on 2026-12-31).
 */
export const VIDEOS: OutsideVideo[] = [
  {
    id: "eV_RZq3lWIY",
    title: "הכרזת העצמאות, חלק א",
    channel: "כאן לומדים",
    chapterId: "independence",
    art: "obj/flag",
  },
  {
    id: "FgK_Q4WZb9c",
    title: "הכרזת העצמאות, חלק ב",
    channel: "כאן לומדים",
    chapterId: "independence",
    art: "obj/document",
  },
  {
    id: "jsqzv7Y_HiU",
    title: "שיעור על הכרזת העצמאות",
    channel: "מערכת השידורים, משרד החינוך",
    chapterId: "independence",
    art: "obj/school",
  },
  {
    id: "weEj0wq_B-0",
    title: "פלורליזם וסובלנות",
    channel: "כאן לומדים",
    chapterId: "democracy",
    art: "obj/people",
  },
  {
    id: "hZirm7KWEmM",
    title: "תרבות פוליטית דמוקרטית",
    channel: "אורט ישראל",
    chapterId: "democracy",
    art: "obj/agreement",
  },
  {
    id: "dHwUEP8QZKM",
    title: "הגבולות של הדמוקרטיה",
    channel: "אורט ישראל",
    chapterId: "defensive-democracy",
    art: "obj/shield",
  },
  {
    id: "njliCJQzzXo",
    title: "איך בנויה הרשות המקומית?",
    channel: "תמיד אזרחות",
    chapterId: "knesset-government",
    art: "obj/building",
  },
  {
    id: "pkbuvwVZLSE",
    title: "מה עושה מבקר המדינה?",
    channel: "משרד מבקר המדינה",
    chapterId: "rule-of-law",
    art: "obj/eye",
  },
];
