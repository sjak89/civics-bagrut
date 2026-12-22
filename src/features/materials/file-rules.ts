export const ACCEPTED_EXTENSIONS = [".pdf", ".docx", ".pptx", ".jpg", ".jpeg", ".png"];
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

/** Returns a Hebrew error, or null when the file can be accepted. */
export function validateFile(file: Pick<File, "name" | "size">) {
  const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  if (!ACCEPTED_EXTENSIONS.includes(extension)) return `${file.name}: סוג הקובץ לא נתמך.`;
  if (file.size > MAX_FILE_BYTES) return `${file.name}: הקובץ גדול מ־20 מ״ב.`;
  return null;
}
