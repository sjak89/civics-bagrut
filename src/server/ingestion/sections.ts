import type { SourcePage, SourceSection } from "./types";

const MAX_SECTION_LENGTH = 3500;
const MIN_SECTION_LENGTH = 160;

/** Splits at headings, then at paragraphs when a section is too long to analyse at once. */
export function splitIntoSections(pages: SourcePage[]): SourceSection[] {
  type Draft = Omit<SourceSection, "position">;
  const drafts: Draft[] = [];
  let current: Draft | null = null;

  for (const page of pages) {
    for (const line of page.text.split("\n")) {
      const heading = line.startsWith("# ") ? line.slice(2).trim() : null;
      const full: boolean =
        current !== null && current.text.length + line.length > MAX_SECTION_LENGTH;
      if (current === null || full || (heading && current.text.length >= MIN_SECTION_LENGTH)) {
        if (current) drafts.push(current);
        // A section that overflows keeps its title, so the parts stay connected.
        current = {
          title: heading ?? (full ? current!.title : null),
          text: "",
          pageStart: page.number,
          pageEnd: page.number,
        };
      }
      current.title ??= heading;
      current.text += `${heading ?? line}\n`;
      if (line.trim()) current.pageEnd = page.number;
    }
  }
  if (current) drafts.push(current);
  return drafts
    .map((draft) => ({ ...draft, text: draft.text.trim() }))
    .filter((draft) => draft.text)
    .map((draft, index) => ({ ...draft, position: index + 1 }));
}
