import { beforeEach, expect, it, vi } from "vitest";

const { rpc, session } = vi.hoisted(() => ({ rpc: vi.fn(), session: { userId: "u1" } }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    rpc,
    auth: { getSession: async () => ({ data: { session: { user: { id: session.userId } } } }) },
  }),
}));
vi.stubEnv("VITE_SUPABASE_URL", "https://x.test");
vi.stubEnv("VITE_SUPABASE_KEY", "key");
const { flushPending, readPending, submitResult } = await import("../src/services/results");

const attempt = {
  id: "a1", testId: "8/tema", topic: "Тема", grade: 8, points: [1, 0], seconds: 60, finishedAt: "2026-01-05T09:00:00Z",
};
const ok = { data: null, error: null };
const offline = { data: null, error: { message: "TypeError: Failed to fetch" } };

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  });
  rpc.mockReset();
  session.userId = "u1";
});

it("надіслана спроба не лишається в браузері", async () => {
  rpc.mockResolvedValue(ok);
  expect(await submitResult("u1", attempt)).toBe("sent");
  expect(rpc).toHaveBeenCalledWith("submit_attempt", expect.objectContaining({ p_id: "a1", p_points: [1, 0], p_duration_s: 60 }));
  expect(readPending("u1")).toEqual([]);
});
it("без інтернету спроба чекає й надсилається пізніше", async () => {
  rpc.mockResolvedValue(offline);
  expect(await submitResult("u1", attempt)).toBe("failed");
  expect(await submitResult("u1", attempt)).toBe("failed");
  expect(readPending("u1")).toEqual([attempt]);
  rpc.mockResolvedValue(ok);
  await flushPending("u1");
  expect(readPending("u1")).toEqual([]);
});
it("відхилену сервером спробу більше не надсилаємо", async () => {
  rpc.mockResolvedValue({ data: null, error: { message: "no_group" } });
  expect(await submitResult("u1", attempt)).toBe("rejected");
  expect(readPending("u1")).toEqual([]);
});
it("спроба не надсилається під акаунтом іншого учня", async () => {
  session.userId = "u2";
  expect(await submitResult("u1", attempt)).toBe("failed");
  expect(rpc).not.toHaveBeenCalled();
  expect(readPending("u1")).toEqual([attempt]);
  expect(readPending("u2")).toEqual([]);
});
