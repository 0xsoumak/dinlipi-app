import { z } from "zod";
import { AUTH_ERROR_REASONS, LIMITS } from "../constants";
import { isValidLocalDate, isValidLocalMonth } from "../dates";

/** Opaque row id: a short prefix and a time-ordered random part, e.g. `ent_0mf1k2a8b…`. */
export const idSchema = z
  .string()
  .trim()
  .regex(/^[a-z]{2,5}_[0-9a-z_]{8,40}$/, { error: "Not a valid id." });

/** Calendar date in the writer's timezone, `YYYY-MM-DD`, and a real date. */
export const localDateSchema = z
  .string()
  .refine(isValidLocalDate, { error: "Use a real date written as YYYY-MM-DD." });

/** Calendar month, `YYYY-MM`. */
export const localMonthSchema = z
  .string()
  .refine(isValidLocalMonth, { error: "Use a month written as YYYY-MM." });

/** UTC ISO timestamp, e.g. `2026-11-30T08:15:00.000Z`. */
export const timestampSchema = z.iso.datetime();

/** Lowercased, trimmed email. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(LIMITS.email)
  .pipe(z.email({ error: "Enter a valid email address." }));

export const pinSchema = z
  .string()
  .regex(new RegExp(`^\\d{${LIMITS.pinLength}}$`), { error: "Your PIN needs 6 digits." });

/** Strips the spaces/dashes people paste in ("123 456"), then expects 6 digits. */
export const totpCodeSchema = z
  .string()
  .transform((s) => s.replace(/[\s-]/g, ""))
  .pipe(
    z.string().regex(new RegExp(`^\\d{${LIMITS.totpDigits}}$`), {
      error: "Enter the 6-digit code from your app.",
    }),
  );

/** Backup codes are shown as XXXX-XXXX; accepted in any case, with or without the dash. */
export const backupCodeSchema = z
  .string()
  .transform((s) => s.toUpperCase().replace(/[^A-Z0-9]/g, ""))
  .pipe(
    z
      .string()
      .length(LIMITS.backupCodeLength, { error: "Backup codes have 8 letters and numbers." }),
  );

/** Query-string integer: "500" → 500. */
export const queryIntSchema = z.coerce.number().int();

/** For PATCH bodies: at least one field must be present. */
export const nonEmpty = (value: object) => Object.values(value).some((v) => v !== undefined);

/* ---------- errors ---------- */

export const ERROR_CODES = [
  "bad_request",
  "validation",
  "unauthorized",
  "forbidden",
  "not_found",
  "conflict",
  "rate_limited",
  "internal",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

/** Every non-2xx API response has this body. */
export const apiErrorSchema = z.object({
  error: z.object({
    code: z.enum(ERROR_CODES),
    /** Human-readable, safe to show as-is. */
    message: z.string(),
    /** Per-field messages for form errors, keyed by input field name. */
    fields: z.record(z.string(), z.string()).optional(),
    /** Auth failures only: which screen the client should show next. */
    reason: z.enum(AUTH_ERROR_REASONS).optional(),
    /** Wrong code/PIN: attempts left before a cooldown or losing device trust. */
    remaining: z.int().nonnegative().optional(),
    /** Rate limits and cooldowns: when trying again will work. */
    retryAt: z.iso.datetime().optional(),
    /** Echoed from the request log, for debugging. */
    requestId: z.string().optional(),
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

/** First message per top-level field of a Zod error, for `ApiError.error.fields`. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length ? String(issue.path[0]) : "_";
    out[key] ??= issue.message;
  }
  return out;
}
