import { describe, expect, it } from "vitest";
import { createApp } from "./app";
import { createTestD1 } from "./test/d1-sqlite";

describe("API", () => {
  const app = createApp();
  const env = { DB: createTestD1().binding };

  it("answers /api/health after a database round trip", async () => {
    const res = await app.request("/api/health", {}, env);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("returns a JSON 404 for unknown paths", async () => {
    const res = await app.request("/api/nope", {}, env);
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: "not_found" } });
  });
});

describe("test database", () => {
  it("has the real migrations applied", () => {
    const { sqlite } = createTestD1();
    const tables = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all()
      .map((r) => (r as { name: string }).name);
    expect(tables).toEqual(expect.arrayContaining(["entries", "settings", "users", "sessions"]));
  });
});
