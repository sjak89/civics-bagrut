import JSZip from "jszip";

import { IngestionError, type FileKind } from "./types";

const startsWith = (data: Uint8Array, bytes: number[]) =>
  bytes.every((byte, i) => data[i] === byte);

/** Decides by content, not by name: a renamed file must not reach the wrong parser. */
export async function detectFileKind(data: Uint8Array, fileName: string): Promise<FileKind> {
  if (data.length === 0) throw new IngestionError("הקובץ ריק.", "never");
  if (startsWith(data, [0x25, 0x50, 0x44, 0x46])) return "pdf";
  if (startsWith(data, [0xff, 0xd8, 0xff]) || startsWith(data, [0x89, 0x50, 0x4e, 0x47]))
    return "image";
  if (startsWith(data, [0xd0, 0xcf, 0x11, 0xe0])) {
    // The same container holds old Word, old PowerPoint and password-protected files.
    if (/\.doc$/i.test(fileName)) return "doc";
    if (/\.(docx|pptx)$/i.test(fileName))
      throw new IngestionError("הקובץ מוגן בסיסמה. צריך לשמור אותו בלי סיסמה.", "never");
  }
  if (startsWith(data, [0x50, 0x4b])) {
    const zip = await openZip(data);
    if (zip.file("word/document.xml")) return "docx";
    if (zip.file("ppt/presentation.xml")) return "pptx";
  }
  if (/\.txt$/i.test(fileName)) return "txt";
  throw new IngestionError("סוג הקובץ לא נתמך, או שהקובץ פגום.", "never");
}

const MAX_UNZIPPED_BYTES = 400 * 1024 * 1024;

export async function openZip(data: Uint8Array) {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch (cause) {
    throw new IngestionError("הקובץ פגום ואי אפשר לפתוח אותו.", "never", { cause });
  }
  let total = 0;
  zip.forEach((_, entry) => {
    const size = (entry as unknown as { _data?: { uncompressedSize?: number } })._data
      ?.uncompressedSize;
    total += size ?? 0;
  });
  if (total > MAX_UNZIPPED_BYTES) throw new IngestionError("הקובץ גדול מדי לאחר פתיחה.", "never");
  return zip;
}
