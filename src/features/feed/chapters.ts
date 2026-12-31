/** The names of the chapters as they fit on a small button, in the order of the course. */
export const CHAPTERS: [id: string, name: string][] = [
  ["independence", "הקמת המדינה"],
  ["nation-state", "לאום ומדינת לאום"],
  ["jewish-character", "מדינה יהודית"],
  ["minorities", "המיעוטים בישראל"],
  ["democracy", "עקרונות הדמוקרטיה"],
  ["human-rights", "זכויות האדם"],
  ["rule-of-law", "שלטון החוק"],
  ["defensive-democracy", "דמוקרטיה מתגוננת"],
  ["constitutional", "חוקה וחוקי יסוד"],
  ["knesset-government", "הכנסת והממשלה"],
  ["judiciary", "הרשות השופטת"],
  ["elective", "אשכול הבחירה"],
];

const names = new Map(CHAPTERS);
export const chapterName = (id: string) => names.get(id) ?? "אזרחות";
