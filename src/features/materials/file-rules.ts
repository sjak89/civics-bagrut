export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const MAX_DOCUMENTS = 100;

/** The type is decided by the extension: phones often report a wrong type, or none. */
const MIME_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  txt: "text/plain",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};

/** With the types listed too, an iPhone converts its HEIC photos to JPEG. */
export const ACCEPTED_FILES = [
  ...Object.keys(MIME_TYPES).map((extension) => `.${extension}`),
  ...new Set(Object.values(MIME_TYPES)),
].join(",");

export function fileTypeOf(fileName: string) {
  const extension = fileName.slice(fileName.lastIndexOf(".") + 1).toLowerCase();
  const mimeType = MIME_TYPES[extension];
  return mimeType ? { extension, mimeType } : null;
}

/** Returns a Hebrew error, or null when the file can be accepted. */
export function validateFile(file: { name: string; size: number }) {
  if (/\.hei[cf]$/i.test(file.name)) {
    return "תמונה בפורמט HEIC לא נתמכת. כדאי לשמור אותה כ־JPG ולנסות שוב.";
  }
  if (/\.ppt$/i.test(file.name)) {
    return "מצגת בפורמט PPT הישן לא נתמכת. כדאי לשמור אותה כ־PPTX ולנסות שוב.";
  }
  if (!fileTypeOf(file.name)) return "סוג הקובץ לא נתמך.";
  if (file.size === 0) return "הקובץ ריק.";
  if (file.size > MAX_FILE_BYTES) return "הקובץ גדול מ־50 מ״ב.";
  return null;
}
