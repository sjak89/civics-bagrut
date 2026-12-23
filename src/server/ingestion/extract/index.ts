import sharp from "sharp";

import { IngestionError, type FileKind, type SourcePage } from "../types";
import { extractPdf, openPdf, renderPdfPage } from "./pdf";
import { extractPptx, listSlideImages } from "./pptx";
import { extractDoc, extractDocx, extractTxt, listWordImages } from "./word";

export async function extractPages(kind: FileKind, data: Uint8Array): Promise<SourcePage[]> {
  switch (kind) {
    case "pdf":
      return extractPdf(data);
    case "docx":
      return extractDocx(data);
    case "doc":
      return extractDoc(data);
    case "pptx":
      return extractPptx(data);
    case "txt":
      return extractTxt(data);
    case "image":
      await prepareImage(data); // Fails now, with a clear message, if the picture is damaged.
      return [{ number: 1, label: "page", text: "", method: "native", vision: "ocr" }];
  }
}

export interface PageImages {
  get(pageNumber: number): Promise<Buffer[]>;
  close(): Promise<void>;
}

/** Opens a document once and hands out the images to read for each of its pages. */
export async function openPageImages(kind: FileKind, data: Uint8Array): Promise<PageImages> {
  switch (kind) {
    case "pdf": {
      const pdf = await openPdf(data);
      return {
        get: async (number) => [await renderPdfPage(pdf, number)],
        close: () => pdf.loadingTask.destroy(),
      };
    }
    case "image":
      return { get: async () => [await prepareImage(data)], close: async () => {} };
    case "pptx":
      return {
        get: async (number) => prepareEntries(await listSlideImages(data, number)),
        close: async () => {},
      };
    case "docx": {
      const images = await listWordImages(data);
      const firstImage = (await extractDocx(data)).length - images.length;
      return {
        get: async (number) =>
          prepareEntries(images.slice(number - 1 - firstImage, number - firstImage)),
        close: async () => {},
      };
    }
    default:
      return { get: async () => [], close: async () => {} };
  }
}

/** Logos and icons are smaller than this and hold no study material. */
const MIN_PICTURE_SIDE = 200;

async function prepareEntries(entries: { async(type: "uint8array"): Promise<Uint8Array> }[]) {
  const pictures = await Promise.all(
    entries.map(async (entry) => {
      const data = await entry.async("uint8array");
      const { width = 0, height = 0 } = await sharp(data)
        .metadata()
        .catch(() => ({ width: 0, height: 0 }));
      return Math.min(width, height) < MIN_PICTURE_SIDE ? null : prepareImage(data);
    }),
  );
  return pictures.filter((picture) => picture !== null);
}

/** Turns phone photos upright and limits their size. */
async function prepareImage(data: Uint8Array) {
  try {
    return await sharp(data, { limitInputPixels: 100_000_000 })
      .rotate()
      .flatten({ background: "#fff" })
      .resize({ width: 2200, height: 2200, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 88 })
      .toBuffer();
  } catch (cause) {
    throw new IngestionError("התמונה פגומה ואי אפשר לקרוא אותה.", "never", { cause });
  }
}
