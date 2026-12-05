// Typed Hono RPC client. Route types come straight from the Worker's
// `AppType`, so a changed endpoint breaks the client at compile time, with no
// codegen step. `createApi` wraps every endpoint; ./react has the hooks.
export { createApi, toQuery } from "./api";
export type { Api, EntryFilters } from "./api";
export { ApiClientError, createClient, unwrap, unwrapText } from "./client";
export type { Client, ClientOptions } from "./client";
