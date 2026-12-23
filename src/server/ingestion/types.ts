export type FileKind = "pdf" | "docx" | "doc" | "pptx" | "txt" | "image";

/** What a source reference points at. Word and text files have no fixed pages. */
export type PageLabel = "page" | "slide" | "part";

/**
 * How the text of a page was obtained:
 * - native: read from the file itself
 * - ocr: transcribed from an image
 * - repaired: read from the file, then corrected against the page image
 */
export type ExtractionMethod = "native" | "ocr" | "repaired";

/** The image work a page still needs before its text can be trusted. */
export type VisionNeed = "none" | "ocr" | "check";

/**
 * One page, slide or part. `text` is plain text in reading order in which a
 * line that starts with "# " is a heading.
 */
export interface SourcePage {
  number: number;
  label: PageLabel;
  text: string;
  method: ExtractionMethod;
  vision: VisionNeed;
}

export interface SourceSection {
  position: number;
  title: string | null;
  text: string;
  pageStart: number;
  pageEnd: number;
}

/**
 * - auto: likely to pass by itself, for example when a service is busy
 * - manual: something has to be fixed first, and then the student can try again
 * - never: trying again cannot help, for example with a password-protected file
 */
export type RetryPolicy = "auto" | "manual" | "never";

/**
 * About the AI service. quota: a limit was reached. busy: it is overloaded.
 * blocked: it refused this content.
 */
export type FailureReason = "quota" | "busy" | "blocked";

interface IngestionErrorDetails extends ErrorOptions {
  reason?: FailureReason;
  /** With "auto": how long to wait before the next try. */
  retryAfterMs?: number;
}

/** A problem the student can act on. The message is shown as is, in Hebrew. */
export class IngestionError extends Error {
  readonly reason?: FailureReason;
  readonly retryAfterMs?: number;

  constructor(
    message: string,
    readonly retry: RetryPolicy,
    { reason, retryAfterMs, ...options }: IngestionErrorDetails = {},
  ) {
    super(message, options);
    this.name = "IngestionError";
    this.reason = reason;
    this.retryAfterMs = retryAfterMs;
  }
}
