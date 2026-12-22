import path from "node:path";

import { createCanvas } from "@napi-rs/canvas";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { TextItem } from "pdfjs-dist/types/src/display/api";

import { cleanText, countLetters, numbersIn } from "../text";
import { IngestionError, type SourcePage } from "../types";

export const MAX_PDF_PAGES = 400;

/** Below this many letters, a page is treated as scanned. */
const MIN_PAGE_LETTERS = 25;
const OCR_LONG_SIDE = 2200;

/** Files that pdf.js reads by itself, so next.config.ts has to list them for the server. */
const pdfjsFiles = (folder: string) =>
  path.join(/* turbopackIgnore: true */ process.cwd(), "node_modules/pdfjs-dist", folder) +
  path.sep;

export async function openPdf(data: Uint8Array): Promise<PDFDocumentProxy> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  try {
    // pdf.js takes ownership of the buffer, so hand it a copy.
    return await pdfjs.getDocument({
      data: data.slice(),
      // A hosted server has no fonts of its own. These cover files that do not carry theirs.
      useSystemFonts: false,
      standardFontDataUrl: pdfjsFiles("standard_fonts"),
      // Decoders of the image formats that scanners often use, JPEG 2000 and JBIG2.
      wasmUrl: pdfjsFiles("wasm"),
      verbosity: 0,
    }).promise;
  } catch (cause) {
    const name = cause instanceof Error ? cause.name : "";
    throw new IngestionError(
      name === "PasswordException"
        ? "הקובץ מוגן בסיסמה. צריך לשמור אותו בלי סיסמה."
        : "קובץ ה־PDF פגום ואי אפשר לפתוח אותו.",
      "never",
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
        "never",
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
        // checked against the page image. See src/server/ai/read-page.ts.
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
  left: number;
  right: number;
}

/** Joins two pieces of one visual line, with a space only where a gap is visible. */
function joinPieces(first: Line, next: Line, rtl: boolean): Line {
  const gap = rtl ? first.left - next.right : next.left - first.right;
  return {
    text: first.text + (gap > next.height * 0.12 ? " " : "") + next.text,
    y: first.y,
    height: Math.max(first.height, next.height),
    left: Math.min(first.left, next.left),
    right: Math.max(first.right, next.right),
  };
}

function linesToText(items: TextItem[], pageNumber: number) {
  const pieces = items
    .filter((item) => item.str.trim() || item.str === " ")
    .map((item) => {
      const left = item.transform[4] as number;
      return {
        text: item.str,
        y: item.transform[5] as number,
        height: item.height || Math.abs(item.transform[3] as number),
        left,
        right: left + item.width,
      };
    });

  // A new line starts when the baseline moves, or when the text jumps to another
  // column. The file's own end-of-line marks are not used: they also appear in
  // the middle of a word wherever its formatting changes.
  const lines: Line[] = [];
  let rtl = false;
  for (const piece of pieces) {
    const last = lines.at(-1);
    const sameBaseline =
      last && Math.abs(last.y - piece.y) <= Math.max(last.height, piece.height) * 0.4;
    if (/\p{Script=Hebrew}|\p{Script=Arabic}/u.test(piece.text)) rtl = true;
    const gap = last ? (rtl ? last.left - piece.right : piece.left - last.right) : 0;
    if (last && sameBaseline && gap > -piece.height && gap < piece.height * 4) {
      lines[lines.length - 1] = joinPieces(last, piece, rtl);
    } else {
      lines.push(piece);
      rtl = /\p{Script=Hebrew}|\p{Script=Arabic}/u.test(piece.text);
    }
  }
  for (const line of lines) line.text = cleanText(line.text);
  if (lines.length === 0) return "";

  const heights = lines
    .flatMap((line) => new Array<number>(line.text.length).fill(line.height))
    .sort((a, b) => a - b);
  const bodyHeight = heights[Math.floor(heights.length / 2)];
  const output: string[] = [];
  let previous: Line | null = null;
  for (const line of lines) {
    if (!line.text || line.text === String(pageNumber)) continue; // Skips the printed page number.
    const isHeading =
      line.height >= bodyHeight * 1.15 &&
      line.text.length <= 90 &&
      /\p{L}{2}/u.test(line.text) &&
      !/[.,;]$/.test(line.text);
    if (previous && Math.abs(previous.y - line.y) > line.height * 2.2) output.push("");
    output.push(isHeading ? `# ${line.text}` : line.text);
    previous = line;
  }
  return cleanText(output.join("\n"));
}
