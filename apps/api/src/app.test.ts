import { describe, expect, it } from "vitest";
import { createApp } from "./app";

describe("API", () => {
  const app = createApp();

  it("answers /api/health", async () => {
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("returns a JSON 404 for unknown paths", async () => {
    const res = await app.request("/api/nope");
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: "not_found" } });
  });
});
