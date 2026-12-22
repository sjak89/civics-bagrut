import { createCanvas } from "@napi-rs/canvas";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { TextItem } from "pdfjs-dist/types/src/display/api";

import { cleanText, countLetters, numbersIn } from "../text";
import { IngestionError, type SourcePage } from "../types";

export const MAX_PDF_PAGES = 400;

/** Below this many letters, a page is treated as scanned. */
const MIN_PAGE_LETTERS = 25;
const OCR_LONG_SIDE = 2200;

export async function openPdf(data: Uint8Array): Promise<PDFDocumentProxy> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  try {
    // pdf.js takes ownership of the buffer, so hand it a copy.
    return await pdfjs.getDocument({ data: data.slice(), useSystemFonts: true, verbosity: 0 })
      .promise;
  } catch (cause) {
    const name = cause instanceof Error ? cause.name : "";
    throw new IngestionError(
      name === "PasswordException"
        ? "הקובץ מוגן בסיסמה. צריך לשמור אותו בלי סיסמה."
        : "קובץ ה־PDF פגום ואי אפשר לפתוח אותו.",
      false,
      { cause },
    );
  }
}

export async function extractPdf(data: Uint8Array): Promise<SourcePage[]> {
  const pdf = await openPdf(data);
  try {
    if (pdf.numPages > MAX_PDF_PAGES) {
      throw new IngestionError(
        `בקובץ ${pdf.numPages} עמודים. אפשר להעלות עד ${MAX_PDF_PAGES} עמודים בקובץ.`,
        false,
      );
    }
    const pages: SourcePage[] = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      const text = linesToText(
        content.items.filter((item): item is TextItem => "str" in item),
        number,
      );
      const scanned = countLetters(text) < MIN_PAGE_LETTERS;
      const hasContent = scanned ? (await page.getOperatorList()).fnArray.length > 0 : true;
      pages.push({
        number,
        label: "page",
        text,
        method: "native",
        // Some files show one digit and store another, so pages with numbers get
        // checked against the page image. See check-text-layer.ts.
        vision: scanned
          ? hasContent
            ? "ocr"
            : "none"
          : numbersIn(text).length > 0
            ? "check"
            : "none",
      });
      page.cleanup();
    }
    return pages;
  } finally {
    await pdf.loadingTask.destroy();
  }
}

export async function renderPdfPage(pdf: PDFDocumentProxy, number: number): Promise<Buffer> {
  const page = await pdf.getPage(number);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: OCR_LONG_SIDE / Math.max(base.width, base.height) });
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({
    canvas: canvas as unknown as HTMLCanvasElement,
    canvasContext: context as unknown as CanvasRenderingContext2D,
    viewport,
  }).promise;
  page.cleanup();
  return canvas.encode("jpeg", 88);
}

interface Line {
  text: string;
  y: number;
  height: number;
}

function linesToText(items: TextItem[], pageNumber: number) {
  const lines: Line[] = [];
  let current: {
    parts: string[];
    y: number;
    height: number;
    edge: number | null;
    rtl: boolean;
  } | null = null;
  const flush = () => {
    if (!current) return;
    const text = cleanText(current.parts.join(""));
    if (text) lines.push({ text, y: current.y, height: current.height });
    current = null;
  };

  for (const item of items) {
    if (item.str) {
      const x = item.transform[4] as number;
      const y = item.transform[5] as number;
      const height = item.height || Math.abs(item.transform[3] as number);
      if (current && Math.abs(current.y - y) > Math.max(current.height, height) * 0.5) flush();
      current ??= { parts: [], y, height, edge: null, rtl: item.dir === "rtl" };
      if (item.dir === "rtl") current.rtl = true;
      // Add a space where there is a visible gap between two runs.
      if (current.edge !== null) {
        const gap = current.rtl ? current.edge - (x + item.width) : x - current.edge;
        if (gap > height * 0.12) current.parts.push(" ");
      }
      current.parts.push(item.str);
      current.edge = current.rtl ? x : x + item.width;
      current.height = Math.max(current.height, height);
    }
    if (item.hasEOL) flush();
  }
  flush();
  if (lines.length === 0) return "";

  const heights = lines
    .flatMap((line) => new Array<number>(line.text.length).fill(line.height))
    .sort((a, b) => a - b);
  const bodyHeight = heights[Math.floor(heights.length / 2)];
  const output: string[] = [];
  let previous: Line | null = null;
  for (const line of lines) {
    if (line.text === String(pageNumber)) continue; // The printed page number.
    const isHeading =
      line.height >= bodyHeight * 1.15 && line.text.length <= 90 && /\p{L}{2}/u.test(line.text);
    if (previous && Math.abs(previous.y - line.y) > line.height * 2.2) output.push("");
    output.push(isHeading ? `# ${line.text}` : line.text);
    previous = line;
  }
  return cleanText(output.join("\n"));
}
