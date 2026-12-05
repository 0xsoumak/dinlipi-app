/** Worker bindings. Phase 2 adds DB (D1); Phase 3 the auth secrets. */
export type Env = Record<string, never>;

export interface AppEnv {
  Bindings: Env;
}
