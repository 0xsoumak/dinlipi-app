import { createApp } from "@dinlipi/api/app";
import { describe, expect, it } from "vitest";
import { createClient } from "./index";

describe("createClient", () => {
  it("reaches the API with end-to-end types", async () => {
    const app = createApp();
    const client = createClient({
      baseUrl: "http://test",
      fetch: ((input: string, init?: RequestInit) => app.request(input, init)) as typeof fetch,
    });
    const res = await client.api.health.$get();
    expect(await res.json()).toEqual({ ok: true });
  });
});
