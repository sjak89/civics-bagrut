/**
 * Rebuilds the test documents in this folder. The texts were written for the
 * tests. Needs LibreOffice for the .doc and .pdf files:
 *   node tests/fixtures/generate.mjs
 */
import { execFileSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { createCanvas } from "@napi-rs/canvas";
import {
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
} from "docx";
import pptxgen from "pptxgenjs";

const dir = import.meta.dirname;
const out = (name) => path.join(dir, name);

const rtl = (text, options = {}) =>
  new Paragraph({
    bidirectional: true,
    ...options,
    children: [new TextRun({ text, rightToLeft: true, ...options.run })],
  });

const word = new Document({
  sections: [
    {
      children: [
        rtl("הפרדת רשויות", { heading: HeadingLevel.HEADING_1 }),
        rtl(
          "הפרדת רשויות היא חלוקת הסמכויות בין הרשות המחוקקת, הרשות המבצעת והרשות השופטת. מטרתה למנוע ריכוז כוח בידי גוף אחד.",
        ),
        rtl("פיקוח של הכנסת", { heading: HeadingLevel.HEADING_2 }),
        rtl("הכנסת, שבה 120 חברים, מפקחת על הממשלה באמצעות שאילתות, ועדות והצעות אי־אמון."),
        new Table({
          visuallyRightToLeft: true,
          rows: [
            ["רשות", "תפקיד מרכזי"],
            ["הכנסת", "חקיקה"],
            ["הממשלה", "ביצוע"],
          ].map(
            (cells) =>
              new TableRow({
                children: cells.map((cell) => new TableCell({ children: [rtl(cell)] })),
              }),
          ),
        }),
      ],
    },
  ],
});
writeFileSync(out("separation.docx"), await Packer.toBuffer(word));

const deck = new pptxgen();
deck.rtlMode = true;
deck.defineSlideMaster({
  title: "BASE",
  objects: [
    {
      placeholder: {
        options: { name: "title", type: "title", x: 0.5, y: 0.3, w: 9, h: 1 },
        text: "",
      },
    },
  ],
});
const first = deck.addSlide({ masterName: "BASE" });
first.addText("זכויות האדם", { placeholder: "title" });
first.addText("זכויות טבעיות הן זכויות שיש לכל אדם מעצם היותו אדם, למשל הזכות לחיים.", {
  x: 0.5,
  y: 1.5,
  w: 9,
  h: 2,
  rtlMode: true,
});
first.addNotes("להזכיר בכיתה את ההבדל בין זכות טבעית לזכות חברתית.");
const second = deck.addSlide({ masterName: "BASE" });
second.addText("הזכות לשוויון", { placeholder: "title" });
second.addTable(
  [
    ["הפליה", "יחס שונה ללא הצדקה"],
    ["הבחנה", "יחס שונה בשל שוני רלוונטי"],
  ],
  { x: 0.5, y: 1.5, w: 9 },
);

const canvas = createCanvas(1400, 700);
const context = canvas.getContext("2d");
context.fillStyle = "#fff";
context.fillRect(0, 0, 1400, 700);
context.fillStyle = "#111";
context.direction = "rtl";
context.textAlign = "right";
context.font = "bold 64px FreeSans";
context.fillText("שלטון החוק", 1320, 120);
context.font = "44px FreeSans";
[
  "שלטון החוק הוא עיקרון שלפיו החוק חל על כולם,",
  "על האזרחים ועל רשויות השלטון במידה שווה.",
  "בשנת 1956 נקבע בפסק דין שיש לסרב",
  "לפקודה בלתי חוקית בעליל.",
].forEach((line, i) => context.fillText(line, 1320, 230 + i * 80));
const jpeg = await canvas.encode("jpeg", 90);
writeFileSync(out("rule-of-law.jpg"), jpeg);
writeFileSync(out("rule-of-law.png"), await canvas.encode("png"));
const third = deck.addSlide();
third.addImage({ data: `image/jpeg;base64,${jpeg.toString("base64")}`, x: 0, y: 0, w: 10, h: 5 });
await deck.writeFile({ fileName: out("rights.pptx") });

const scan = new Document({
  sections: [
    {
      children: [
        new Paragraph({
          children: [
            new ImageRun({ type: "jpg", data: jpeg, transformation: { width: 600, height: 300 } }),
          ],
        }),
      ],
    },
  ],
});
writeFileSync(out("scan.docx"), await Packer.toBuffer(scan));

const convert = (from, to) =>
  execFileSync("soffice", ["--headless", "--convert-to", to, "--outdir", dir, out(from)], {
    stdio: "ignore",
  });
convert("separation.docx", "doc");
convert("separation.docx", "pdf");
convert("scan.docx", "pdf");
rmSync(out("scan.docx.tmp"), { force: true });

const txt = "# פלורליזם\nפלורליזם הוא הכרה בקיומן של קבוצות שונות בחברה ובזכותן להתארגן.\n";
writeFileSync(out("pluralism.txt"), txt);
// The same text as saved by old Hebrew Windows programs.
writeFileSync(
  out("pluralism-windows1255.txt"),
  Buffer.from(
    [...txt].map((char) =>
      char >= "א" && char <= "ת" ? char.charCodeAt(0) - 0x5d0 + 0xe0 : char.charCodeAt(0),
    ),
  ),
);
