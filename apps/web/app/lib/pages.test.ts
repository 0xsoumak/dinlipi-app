// The outbox never loses a page: it waits through failures, keeps a feeling
// chosen meanwhile, and puts a page the server refuses back on the draft.
import { ApiClientError } from "@dinlipi/api-client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const store = new Map<string, string>();
vi.stubGlobal("window", {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  },
  addEventListener: () => {},
});
vi.stubGlobal("document", { addEventListener: () => {}, visibilityState: "visible" });

const create = vi.fn();
const update = vi.fn();
vi.mock("./api", () => ({
  api: {
    entries: {
      create: (...a: unknown[]) => create(...a),
      update: (...a: unknown[]) => update(...a),
    },
  },
  queryClient: { invalidateQueries: () => Promise.resolve() },
  deviceTimeZone: () => "Asia/Kolkata",
  isSessionEnded: (e: unknown) => e instanceof ApiClientError && e.status === 401,
}));

const pages = await import("./pages");
const outbox = (uid: string) => JSON.parse(store.get(`dinlipi:outbox:${uid}`) ?? "[]") as unknown[];
const saved = (body: object) => ({ mood: null, ...body });
let n = 0;

beforeEach(() => {
  vi.useFakeTimers();
  create.mockReset();
  update.mockReset();
  pages.startPages(`usr_test${++n}aaaaaaaa`);
});
const uid = () => `usr_test${n}aaaaaaaa`;

describe("drafts", () => {
  it("are kept per account", () => {
    pages.saveDraft({ body: "mine", kind: "dream" });
    expect(pages.loadDraft()).toEqual({ body: "mine", kind: "dream" });
    pages.startPages("usr_someoneelse1");
    expect(pages.loadDraft()).toEqual({ body: "", kind: "thought" });
  });
});

describe("putting a page down", () => {
  it("clears the draft and saves the page with an id made here", async () => {
    create.mockImplementation(async (p: object) => saved(p));
    pages.saveDraft({ body: "hello", kind: "thought" });
    const page = await pages.putDown({ body: "hello", kind: "thought" });
    expect(page?.id).toMatch(/^ent_/);
    expect(pages.loadDraft().body).toBe("");
    await vi.waitFor(() => expect(outbox(uid())).toEqual([]));
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ id: page!.id, body: "hello" }));
  });

  it("waits through a lost connection, then sends the same id again", async () => {
    create.mockRejectedValueOnce(new TypeError("offline"));
    const page = await pages.putDown({ body: "offline thought", kind: "thought" });
    await vi.waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(outbox(uid())).toHaveLength(1);

    create.mockImplementation(async (p: object) => saved(p));
    await vi.advanceTimersByTimeAsync(11_000);
    await vi.waitFor(() => expect(outbox(uid())).toEqual([]));
    expect(create.mock.calls.map((c) => (c[0] as { id: string }).id)).toEqual([page!.id, page!.id]);
  });

  it("keeps a feeling chosen while the page waits", async () => {
    create.mockRejectedValueOnce(new TypeError("offline"));
    const page = (await pages.putDown({ body: "x", kind: "dream" }))!;
    await vi.waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    await pages.setPageMood(page.id, 3);

    create.mockImplementation(async (p: object) => saved(p));
    await pages.flush();
    expect(create).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: page.id, mood: 3, kind: "dream" }),
    );
  });

  it("puts a page the server refuses back on the draft, so nothing is lost", async () => {
    create.mockRejectedValueOnce(new ApiClientError(400, { code: "bad_request", message: "no" }));
    await pages.putDown({ body: "refused", kind: "thought" });
    await vi.waitFor(() => expect(outbox(uid())).toEqual([]));
    expect(pages.loadDraft().body).toBe("refused");
  });

  it("holds pages while signed out, for the next sign-in", async () => {
    create.mockRejectedValueOnce(
      new ApiClientError(401, { code: "unauthorized", message: "x", reason: "expired" }),
    );
    await pages.putDown({ body: "later", kind: "thought" });
    await vi.waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(outbox(uid())).toHaveLength(1);
  });

  it("refuses an empty page", async () => {
    expect(await pages.putDown({ body: "  \n ", kind: "thought" })).toBeNull();
    expect(create).not.toHaveBeenCalled();
  });
});
