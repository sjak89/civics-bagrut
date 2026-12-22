import path from "node:path";

import { XMLParser } from "fast-xml-parser";

import { openZip } from "../file-kind";
import { cleanText, countLetters } from "../text";
import type { SourcePage } from "../types";
import { parseRelations } from "./word";

type XmlNode = Record<string, unknown>;

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@",
  preserveOrder: false,
  trimValues: false,
  isArray: (name) =>
    ["p:sp", "a:p", "a:r", "p:grpSp", "p:graphicFrame", "a:tr", "a:tc", "p:sldId"].includes(name),
});

export async function extractPptx(data: Uint8Array): Promise<SourcePage[]> {
  const zip = await openZip(data);
  const slides = await listSlides(data);
  return Promise.all(
    slides.map(async (slidePath, index): Promise<SourcePage> => {
      const xml = await zip.file(slidePath)!.async("string");
      const tree = ((parser.parse(xml)["p:sld"] as XmlNode)?.["p:cSld"] as XmlNode)?.[
        "p:spTree"
      ] as XmlNode;
      const notes = await readNotes(zip, slidePath);
      const text = cleanText(
        [...readShapes(tree), ...(notes ? ["", "# הערות לשקף", notes] : [])].join("\n"),
      );
      const hasPicture = xml.includes("<p:pic>") || xml.includes("<p:pic ");
      return {
        number: index + 1,
        label: "slide",
        text,
        method: "native",
        vision: hasPicture && countLetters(text) < 40 ? "ocr" : "none",
      };
    }),
  );
}

/** The pictures on one slide, used when the slide has almost no text of its own. */
export async function listSlideImages(data: Uint8Array, slideNumber: number) {
  const zip = await openZip(data);
  const slidePath = (await listSlides(data))[slideNumber - 1];
  const relations = await zip.file(relationsPath(slidePath))?.async("string");
  if (!relations) return [];
  return [...parseRelations(relations).values()]
    .filter((target) => /\.(jpe?g|png)$/i.test(target))
    .map((target) => zip.file(path.posix.join(path.posix.dirname(slidePath), target)))
    .filter((entry) => entry !== null);
}

/** Slides in presentation order, which can differ from their file names. */
async function listSlides(data: Uint8Array) {
  const zip = await openZip(data);
  const presentation = parser.parse(await zip.file("ppt/presentation.xml")!.async("string"))[
    "p:presentation"
  ] as XmlNode;
  const relations = parseRelations(
    await zip.file("ppt/_rels/presentation.xml.rels")!.async("string"),
  );
  const ids = ((presentation["p:sldIdLst"] as XmlNode)?.["p:sldId"] ?? []) as XmlNode[];
  return ids.flatMap((id) => {
    const target = relations.get(id["@r:id"] as string);
    return target ? [path.posix.join("ppt", target)] : [];
  });
}

function relationsPath(filePath: string) {
  return path.posix.join(
    path.posix.dirname(filePath),
    "_rels",
    `${path.posix.basename(filePath)}.rels`,
  );
}

async function readNotes(zip: Awaited<ReturnType<typeof openZip>>, slidePath: string) {
  const relations = await zip.file(relationsPath(slidePath))?.async("string");
  const target =
    relations &&
    [...parseRelations(relations).values()].find((value) => value.includes("notesSlide"));
  if (!target) return "";
  const xml = await zip
    .file(path.posix.join(path.posix.dirname(slidePath), target))
    ?.async("string");
  if (!xml) return "";
  const tree = ((parser.parse(xml)["p:notes"] as XmlNode)?.["p:cSld"] as XmlNode)?.[
    "p:spTree"
  ] as XmlNode;
  const body = ((tree?.["p:sp"] ?? []) as XmlNode[]).filter(
    (shape) => placeholderType(shape) === "body",
  );
  return cleanText(body.map((shape) => readParagraphs(shape["p:txBody"] as XmlNode)).join("\n"));
}

function placeholderType(shape: XmlNode) {
  const props = (shape["p:nvSpPr"] as XmlNode)?.["p:nvPr"] as XmlNode | undefined;
  return (props?.["p:ph"] as XmlNode | undefined)?.["@type"] as string | undefined;
}

function readShapes(tree: XmlNode | undefined): string[] {
  if (!tree) return [];
  const shapes = (tree["p:sp"] ?? []) as XmlNode[];
  const isTitle = (shape: XmlNode) => ["title", "ctrTitle"].includes(placeholderType(shape) ?? "");
  const titles = shapes.filter(isTitle).map((shape) =>
    readParagraphs(shape["p:txBody"] as XmlNode)
      .replace(/\s+/g, " ")
      .trim(),
  );
  const bodies = shapes
    .filter(
      (shape) => !isTitle(shape) && !["sldNum", "dt", "ftr"].includes(placeholderType(shape) ?? ""),
    )
    .map((shape) => readParagraphs(shape["p:txBody"] as XmlNode));
  const tables = ((tree["p:graphicFrame"] ?? []) as XmlNode[]).map(readTable);
  const groups = ((tree["p:grpSp"] ?? []) as XmlNode[]).flatMap(readShapes);
  return [...titles.filter(Boolean).map((title) => `# ${title}`), ...bodies, ...tables, ...groups];
}

function readTable(frame: XmlNode) {
  const table = ((frame["a:graphic"] as XmlNode)?.["a:graphicData"] as XmlNode)?.["a:tbl"] as
    XmlNode | undefined;
  return ((table?.["a:tr"] ?? []) as XmlNode[])
    .map((row) =>
      ((row["a:tc"] ?? []) as XmlNode[])
        .map((cell) => readParagraphs(cell["a:txBody"] as XmlNode))
        .join(" | "),
    )
    .join("\n");
}

function readParagraphs(body: XmlNode | undefined) {
  return ((body?.["a:p"] ?? []) as XmlNode[])
    .map((paragraph) =>
      ((paragraph?.["a:r"] ?? []) as XmlNode[])
        .map((run) => {
          const value = run["a:t"];
          return typeof value === "object" && value
            ? String((value as XmlNode)["#text"] ?? "")
            : String(value ?? "");
        })
        .join(""),
    )
    .join("\n");
}
