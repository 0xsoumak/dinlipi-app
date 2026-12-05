// Test-only credentials for the throwaway e2e database (apps/web/.e2e, made
// fresh on every run by e2e/server.ts). Nothing here works anywhere else.
import { totpAt } from "@dinlipi/api/auth-core";

export const PORT = 8789;
export const BASE_URL = `http://localhost:${PORT}`;

export interface E2eUser {
  email: string;
  pin: string;
  /** Base32 authenticator secret, so tests can make real codes. */
  totpSecret: string;
}

/** Two years of sample pages (the dev data): the calendar, search and performance. */
export const WRITER: E2eUser = {
  email: "writer@dinlipi.test",
  pin: "482916",
  totpSecret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP",
};

/** The current authenticator code (each 30-second code works once per user). */
export const totpCode = (user: E2eUser) => totpAt(user.totpSecret, Date.now());
