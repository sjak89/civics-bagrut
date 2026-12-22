/**
 * What the app can really do today. The UI reads these flags to decide whether
 * to show "sample data" and "not connected yet" notices, so a feature can never
 * look live before its backend is. Flip a flag only when the service behind it
 * in `src/services` is implemented.
 */
export const capabilities = {
  /** Accounts and saved progress (Supabase). */
  database: true,
  /** Conversations with the tutor (Gemini). */
  tutor: true,
  /** Grading of open questions (Gemini). */
  ai: false,
  /** Uploading and analysing study materials. */
  documentProcessing: true,
  /** Microphone capture, transcription and spoken questions. */
  voice: false,
} as const;

export type Capability = keyof typeof capabilities;
