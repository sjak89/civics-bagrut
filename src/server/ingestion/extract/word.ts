import { XMLParser } from "fast-xml-parser";
import mammoth from "mammoth";
import WordExtractor from "word-extractor";

import { openZip } from "../file-kind";
import { cleanText, countLetters } from "../text";
import { IngestionError, type SourcePage } from "../types";

const TARGET_PART_LENGTH = 6000;

/** Word files have no fixed pages, so the text is split into numbered parts at headings. */
export async function extractDocx(data: Uint8Array): Promise<SourcePage[]> {
  let html: string;
  try {
    const result = await mammoth.convertToHtml(
      { buffer: Buffer.from(data) },
      { convertImage: mammoth.images.imgElement(async () => ({ src: "" })) },
    );
    html = result.value;
  } catch (cause) {
    throw new IngestionError("קובץ ה־Word פגום ואי אפשר לקרוא אותו.", false, { cause });
  }
  const parts = toParts(htmlToText(html));
  const images = await listWordImages(data);
  if (images.length > 0 && countLetters(parts.map((part) => part.text).join("")) < 200) {
    // A Word file that only wraps photos: each photo is read as its own part.
    return images.map((_, index) => ({
      number: index + 1,
      label: "part",
      text: "",
      method: "native",
      vision: "ocr",
    }));
  }
  return parts;
}

export async function listWordImages(data: Uint8Array) {
  const zip = await openZip(data);
  const document = await zip.file("word/document.xml")!.async("string");
  const relations = (await zip.file("word/_rels/document.xml.rels")?.async("string")) ?? "";
  const targets = parseRelations(relations);
  const ids = [...document.matchAll(/r:embed="([^"]+)"/g)].map((match) => match[1]);
  return ids
    .flatMap((id) => {
      const target = targets.get(id);
      return target && /\.(jpe?g|png)$/i.test(target) ? [zip.file(`word/${target}`)] : [];
    })
    .filter((entry) => entry !== null);
}

export async function extractDoc(data: Uint8Array): Promise<SourcePage[]> {
  try {
    const document = await new WordExtractor().extract(Buffer.from(data));
    const text = [document.getBody(), document.getFootnotes(), document.getEndnotes()]
      .filter(Boolean)
      .join("\n\n");
    return toParts(cleanText(text));
  } catch (cause) {
    throw new IngestionError(
      "אי אפשר לקרוא את קובץ ה־DOC. כדאי לשמור אותו כ־DOCX או כ־PDF ולהעלות שוב.",
      false,
      {
        cause,
      },
    );
  }
}

const TEXT_ENCODINGS = ["utf-8", "windows-1255"];

export function extractTxt(data: Uint8Array): SourcePage[] {
  const utf16 = (data[0] === 0xff && data[1] === 0xfe) || (data[0] === 0xfe && data[1] === 0xff);
  for (const encoding of utf16 ? [data[0] === 0xff ? "utf-16le" : "utf-16be"] : TEXT_ENCODINGS) {
    try {
      return toParts(cleanText(new TextDecoder(encoding, { fatal: true }).decode(data)));
    } catch {
      // Not this encoding; try the next one.
    }
  }
  throw new IngestionError("אי אפשר לזהות את קידוד קובץ הטקסט. כדאי לשמור אותו כ־UTF-8.", false);
}

export function parseRelations(xml: string) {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "",
    isArray: (name) => name === "Relationship",
  });
  const list = (parser.parse(xml)?.Relationships?.Relationship ?? []) as {
    Id: string;
    Target: string;
    Type: string;
  }[];
  return new Map(list.map((relation) => [relation.Id, relation.Target]));
}

function toParts(text: string): SourcePage[] {
  if (!text) return [];
  const parts: string[] = [];
  let current: string[] = [];
  let length = 0;
  for (const line of text.split("\n")) {
    const breakHere =
      length >= TARGET_PART_LENGTH || (length >= TARGET_PART_LENGTH / 2 && line.startsWith("# "));
    if (breakHere) {
      parts.push(current.join("\n"));
      current = [];
      length = 0;
    }
    current.push(line);
    length += line.length;
  }
  parts.push(current.join("\n"));
  return parts
    .map(cleanText)
    .filter(Boolean)
    .map((part, index) => ({
      number: index + 1,
      label: "part",
      text: part,
      method: "native",
      vision: "none",
    }));
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  "#39": "'",
  nbsp: " ",
};

/** mammoth produces a small, known set of tags, so a full HTML parser is not needed. */
function htmlToText(html: string) {
  return cleanText(
    html
      .replace(
        /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/g,
        (_, inner: string) => `\n\n# ${stripTags(inner)}\n`,
      )
      // A paragraph that is entirely bold is how most students write a heading.
      .replace(
        /<p>\s*<strong>((?:(?!<\/?(?:p|strong)>)[\s\S]){2,90})<\/strong>\s*<\/p>/g,
        (_, inner: string) => `\n\n# ${stripTags(inner)}\n`,
      )
      .replace(/<li[^>]*>/g, "\n- ")
      .replace(/<br\s*\/?>/g, "\n")
      .replace(/<\/(?:td|th)>/g, " | ")
      .replace(/<\/(?:p|tr|li|table|ul|ol)>/g, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&(#?\w+);/g, (match, name: string) => ENTITIES[name] ?? match),
  );
}

function stripTags(html: string) {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
