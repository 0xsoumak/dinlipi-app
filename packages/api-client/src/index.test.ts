import { createApp } from "@dinlipi/api/app";
import { createTestD1 } from "@dinlipi/api/testing";
import { describe, expect, it } from "vitest";
import { createClient } from "./index";

describe("createClient", () => {
  it("reaches the API with end-to-end types", async () => {
    const app = createApp();
    const env = { DB: createTestD1().binding };
    const client = createClient({
      baseUrl: "http://test",
      fetch: ((input: string, init?: RequestInit) => app.request(input, init, env)) as typeof fetch,
    });
    const res = await client.api.health.$get();
    expect(await res.json()).toEqual({ ok: true });
  });
});
