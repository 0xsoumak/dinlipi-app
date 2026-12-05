import { createApp } from "@dinlipi/api/app";
import { createTestD1 } from "@dinlipi/api/testing";
import { describe, expect, it } from "vitest";
import { ApiClientError, createApi, createClient, toQuery, unwrap } from "./index";

const env = {
  DB: createTestD1().binding,
  PIN_PEPPER: "test-pepper-test-pepper-test-pepper",
  TOTP_ENC_KEY: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))),
  TOKEN_HMAC_KEY: "test-hmac-test-hmac-test-hmac-test",
};

function options() {
  const app = createApp();
  return {
    baseUrl: "http://test",
    fetch: ((input: string, init?: RequestInit) => app.request(input, init, env)) as typeof fetch,
  };
}
const client = () => createClient(options());

describe("createClient", () => {
  it("reaches the API with end-to-end types", async () => {
    expect(await unwrap(client().api.health.$get())).toEqual({ ok: true });
  });

  it("sends the CSRF header, so mutating requests get through", async () => {
    const res = await unwrap(client().api.auth.start.$post({ json: { email: "a@b.co" } }));
    expect(res).toMatchObject({ next: "totp" });
  });

  it("turns error bodies into ApiClientError", async () => {
    const err = await unwrap(client().api.settings.$get()).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiClientError);
    expect(err).toMatchObject({ status: 401, code: "unauthorized" });
  });
});

describe("createApi", () => {
  it("wraps every endpoint with typed results and errors", async () => {
    const api = createApi(options());
    expect(await api.health()).toEqual({ ok: true });
    expect(await api.auth.start("a@b.co")).toEqual({ next: "totp" });
    await expect(api.entries.list({ from: "2026-01-01", to: "2026-01-31" })).rejects.toMatchObject({
      status: 401,
    });
  });

  it("drops empty filters from query strings", () => {
    expect(toQuery({ kind: undefined, mood: 0, q: "", year: 2026, cursor: null })).toEqual({
      mood: "0",
      year: "2026",
    });
  });
});
