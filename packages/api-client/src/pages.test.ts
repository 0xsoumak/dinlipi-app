// The outbox never loses a page: it waits through failures, keeps a feeling
// chosen meanwhile, and puts a page the server refuses back on the draft.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClientError } from "./client";
import { createPages } from "./pages";

const store = new Map<string, string>();
const create = vi.fn();
const update = vi.fn();
const pages = createPages({
  api: { entries: { create, update } } as never,
  timeZone: () => "Asia/Kolkata",
  storage: {
    get: (k) => store.get(k) ?? null,
    set: (k, v) => (v === null ? store.delete(k) : store.set(k, v), true),
  },
});
const outbox = (uid: string) => JSON.parse(store.get(`dinlipi:outbox:${uid}`) ?? "[]") as unknown[];
const saved = (body: object) => ({ mood: null, ...body });
let n = 0;

beforeEach(() => {
  vi.useFakeTimers();
  create.mockReset();
  update.mockReset();
  pages.start(`usr_test${++n}aaaaaaaa`);
});
const uid = () => `usr_test${n}aaaaaaaa`;

describe("drafts", () => {
  it("are kept per account", () => {
    pages.saveDraft({ body: "mine", kind: "dream" });
    expect(pages.loadDraft()).toEqual({ body: "mine", kind: "dream" });
    pages.start("usr_someoneelse1");
    expect(pages.loadDraft()).toEqual({ body: "", kind: "thought" });
  });

  it("close on sign-out and stay on the device for the next sign-in", async () => {
    create.mockRejectedValue(new TypeError("offline"));
    pages.saveDraft({ body: "half a thought", kind: "thought" });
    await pages.putDown({ body: "waiting", kind: "thought" });
    pages.saveDraft({ body: "half a thought", kind: "thought" });

    pages.stop();
    expect(pages.currentUser()).toBeNull();
    expect(pages.pendingCount()).toBe(0);
    expect(pages.loadDraft().body).toBe("");
    expect(await pages.putDown({ body: "nobody", kind: "thought" })).toBeNull();

    pages.start(uid());
    expect(pages.currentUser()).toBe(uid());
    expect(pages.loadDraft().body).toBe("half a thought");
    expect(pages.pendingCount()).toBe(1);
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
    await pages.setMood(page.id, 3);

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
