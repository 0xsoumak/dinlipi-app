/** Worker bindings. Phase 3 adds the auth secrets. */
export interface Env {
  DB: D1Database;
}

export interface AppEnv {
  Bindings: Env;
}
