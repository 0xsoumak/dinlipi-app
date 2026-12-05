// The Worker: /api/* runs this Hono app; every other path is a static file
// from the web build (wrangler.toml [assets]).
import { createApp } from "./app";
import type { Env } from "./types";

export type { AppType } from "./app";
export type { Env } from "./types";

const app = createApp();

export default {
  fetch: (request, env, ctx) => app.fetch(request, env, ctx),
} satisfies ExportedHandler<Env>;
