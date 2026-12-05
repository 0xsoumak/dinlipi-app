import type { Db } from "@dinlipi/db";
import type { DevicePlatform } from "@dinlipi/shared";
import type { AuthSecrets } from "./auth/credentials";

/** Worker bindings: D1 and the three auth secrets. */
export interface Env extends AuthSecrets {
  DB: D1Database;
}

/** Who is making the request, set by `requireAuth`. */
export interface AuthContext {
  userId: string;
  email: string;
  isDev: boolean;
  sessionId: string;
  deviceId: string;
  platform: DevicePlatform;
}

export type AppVariables = AppEnv["Variables"];

export interface AppEnv {
  Bindings: Env;
  Variables: {
    db: Db;
    /** Request time in ms: one clock per request, injectable in tests. */
    now: number;
    requestId: string;
    auth: AuthContext;
  };
}
