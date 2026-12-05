// Typed Hono RPC client. Route types come straight from the Worker's
// `AppType`, so a changed endpoint breaks the client at compile time, with no
// codegen step. Per-endpoint helpers and TanStack Query hooks arrive in Phase 5.
export { ApiClientError, createClient, unwrap, unwrapText } from "./client";
export type { Client, ClientOptions } from "./client";
