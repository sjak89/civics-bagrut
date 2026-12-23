import { readFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { extractPages, openPageImages } from "@/server/ingestion/extract";
import { detectFileKind } from "@/server/ingestion/file-kind";
import { detectLanguage } from "@/server/ingestion/language";
import { splitIntoSections } from "@/server/ingestion/sections";
import { quoteCoverage } from "@/server/ingestion/text";

const load = (name: string) =>
  new Uint8Array(readFileSync(path.join(__dirname, "../fixtures", name)));
async function extract(name: string) {
  const data = load(name);
  const kind = await detectFileKind(data, name);
  return { kind, data, pages: await extractPages(kind, data) };
}

describe("text files", () => {
  it.each(["separation.docx", "separation.doc", "separation.pdf"])(
    "%s keeps the Hebrew text in order",
    async (name) => {
      const { pages } = await extract(name);
      const text = pages.map((page) => page.text).join("\n");
      expect(text).toContain(
        "הפרדת רשויות היא חלוקת הסמכויות בין הרשות המחוקקת, הרשות המבצעת והרשות השופטת.",
      );
      expect(text).toContain("שבה 120 חברים");
      expect(text).toContain("הממשלה");
      expect(detectLanguage(text)).toBe("he");
    },
  );

  it("finds headings in Word and PDF", async () => {
    for (const name of ["separation.docx", "separation.pdf"]) {
      const { pages } = await extract(name);
      expect(pages[0].text, name).toContain("# הפרדת רשויות");
    }
  });

  it("asks for an image check only where a PDF page has numbers", async () => {
    const { pages } = await extract("separation.pdf");
    expect(pages[0].vision).toBe("check");
  });

  it.each(["pluralism.txt", "pluralism-windows1255.txt"])(
    "%s is decoded correctly",
    async (name) => {
      const { kind, pages } = await extract(name);
      expect(kind).toBe("txt");
      expect(pages[0].text).toContain("פלורליזם הוא הכרה בקיומן של קבוצות שונות");
    },
  );
});

describe("PowerPoint", () => {
  it("reads titles, bodies, tables and notes slide by slide", async () => {
    const { pages } = await extract("rights.pptx");
    expect(pages.map((page) => [page.label, page.number])).toEqual([
      ["slide", 1],
      ["slide", 2],
      ["slide", 3],
    ]);
    expect(pages[0].text).toContain("# זכויות האדם");
    expect(pages[0].text).toContain("הזכות לחיים");
    expect(pages[0].text).toContain("ההבדל בין זכות טבעית לזכות חברתית");
    expect(pages[1].text).toContain("הפליה | יחס שונה ללא הצדקה");
  });

  it("sends a slide that is only a picture to OCR", async () => {
    const { data, pages } = await extract("rights.pptx");
    expect(pages.map((page) => page.vision)).toEqual(["none", "none", "ocr"]);
    const images = await openPageImages("pptx", data);
    expect(await images.get(3)).toHaveLength(1);
  });
});

describe("scans and photos", () => {
  it.each(["rule-of-law.jpg", "rule-of-law.png", "scan.pdf", "scan.docx"])(
    "%s is sent to OCR with an image",
    async (name) => {
      const { kind, data, pages } = await extract(name);
      expect(pages.map((page) => page.vision)).toEqual(["ocr"]);
      const images = await openPageImages(kind, data);
      const [image] = await images.get(1);
      expect([...image.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
      await images.close();
    },
  );

  it("shows a scan that is stored as JPEG 2000, and not an empty page", async () => {
    const { kind, data, pages } = await extract("scan-jpeg2000.pdf");
    expect(pages.map((page) => page.vision)).toEqual(["ocr"]);
    const images = await openPageImages(kind, data);
    const { channels } = await sharp((await images.get(1))[0]).stats();
    expect(channels[0].min).toBeLessThan(80);
    await images.close();
  });
});

describe("bad files", () => {
  it.each([
    ["empty.pdf", new Uint8Array()],
    ["broken.pdf", new TextEncoder().encode("%PDF-1.7 not really")],
    ["program.docx", new TextEncoder().encode("MZ not a document")],
    ["broken.jpg", new Uint8Array([0xff, 0xd8, 0xff, 0, 0])],
  ])("%s gives a Hebrew message and is not retried", async (name, data) => {
    const run = async () => extractPages(await detectFileKind(data, name), data);
    await expect(run()).rejects.toMatchObject({
      name: "IngestionError",
      retry: "never",
      message: expect.stringMatching(/[א-ת]/),
    });
  });
});

describe("sections", () => {
  it("splits at headings and keeps the pages", () => {
    const body = "משפט ארוך על הנושא. ".repeat(12);
    const sections = splitIntoSections([
      {
        number: 1,
        label: "page",
        method: "native",
        vision: "none",
        text: `# ראשון\n${body}\n# שני\n${body}`,
      },
      {
        number: 2,
        label: "page",
        method: "native",
        vision: "none",
        text: `${body}\n# שלישי\n${body}`,
      },
    ]);
    expect(sections.map(({ title, pageStart, pageEnd }) => [title, pageStart, pageEnd])).toEqual([
      ["ראשון", 1, 1],
      ["שני", 1, 2],
      ["שלישי", 2, 2],
    ]);
  });
});

describe("quoteCoverage", () => {
  const source = "ישנם חמישה תנאים לבחירות דמוקרטיות: 1. כלליות לכל אזרח 2. חשאיות מאחורי פרגוד";

  it("accepts a quote that skips words, when every part is in the source", () => {
    expect(quoteCoverage("חמישה תנאים... 1. כלליות… 2. חשאיות", source)).toBe(1);
  });

  it("rejects it when one part is invented", () => {
    expect(quoteCoverage("חמישה תנאים... עצמאות הרשות השופטת", source)).toBe(0);
  });
});
