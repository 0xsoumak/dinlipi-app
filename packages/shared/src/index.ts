// Shared by the API, web and Android apps. Zod schemas, date helpers and the
// Markdown renderer arrive in Phase 2 (plan.md).
export const APP_NAME = "Dinlipi";

/** The five feelings, in order: the stored value is the index (0–4). */
export const FEELINGS = ["Heavy", "Low", "Okay", "Good", "Bright"] as const;
export type Feeling = 0 | 1 | 2 | 3 | 4;
