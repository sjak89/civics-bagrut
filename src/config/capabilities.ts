/**
 * What the app can really do today. The UI reads these flags to decide whether
 * to show "sample data" and "not connected yet" notices, so a feature can never
 * look live before its backend is. Flip a flag only when the service behind it
 * in `src/services` is implemented.
 */
export const capabilities = {
  /** Accounts and saved progress (Supabase). */
  database: false,
  /** Tutor answers and open-question grading (OpenAI). */
  ai: false,
  /** Uploading and analysing study materials. */
  documentProcessing: false,
  /** Microphone capture, transcription and spoken questions. */
  voice: false,
} as const;

export type Capability = keyof typeof capabilities;
