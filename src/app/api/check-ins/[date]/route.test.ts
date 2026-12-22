import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  session: vi.fn(),
  readCheckIn: vi.fn(),
  saveCheckIn: vi.fn(),
  clearCheckIn: vi.fn(),
  listCheckInFields: vi.fn(),
  readPromptHistory: vi.fn(),
  revalidatePath: vi.fn(),
  refreshAnalysesSoon: vi.fn(),
}));
vi.mock("@/lib/auth-session", () => ({ getRequestSession: m.session }));
vi.mock("@/lib/checkIns", () => ({
  readCheckIn: m.readCheckIn,
  saveCheckIn: m.saveCheckIn,
  clearCheckIn: m.clearCheckIn,
  listCheckInFields: m.listCheckInFields,
}));
vi.mock("@/lib/promptHistory", () => ({ readPromptHistory: m.readPromptHistory }));
vi.mock("@/lib/database", () => ({ getDatabasePool: vi.fn() }));
vi.mock("@/lib/analysis/analysisResults", () => ({ refreshAnalysesSoon: m.refreshAnalysesSoon }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidatePath }));
import { DELETE, GET, PUT } from "./route";

const url = (date: string, query = "") => `http://localhost/api/check-ins/${date}${query}`;
const ctx = (date: string) => ({ params: Promise.resolve({ date }) });
const put = (date: string, body: unknown, type = "application/json") =>
  PUT(
    new Request(url(date), {
      method: "PUT",
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers: { "Content-Type": type },
    }),
    ctx(date),
  );

beforeEach(() => {
  for (const fn of Object.values(m)) fn.mockReset();
  m.session.mockResolvedValue({ user: { id: "owner-1" } });
  m.listCheckInFields.mockResolvedValue([]);
  m.readPromptHistory.mockResolvedValue({ hrv: [], resting_heart_rate: [], sleep_duration: [] });
});

it("reads a day for the signed-in owner", async () => {
  const saved = { date: "2026-11-01", revision: "r1", answers: { f1: { kind: "score", score: 3 } } };
  m.readCheckIn.mockResolvedValue(saved);
  const response = await GET(new Request(url("2026-11-01")), ctx("2026-11-01"));
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(await response.json()).toEqual({ date: "2026-11-01", checkIn: saved, prompts: [] });
  expect(m.readCheckIn).toHaveBeenCalledWith("owner-1", "2026-11-01");
  // An old day never gets questions, so the metric history isn't read.
  expect(m.readPromptHistory).not.toHaveBeenCalled();
});

it("returns null for a day with no check-in", async () => {
  m.readCheckIn.mockResolvedValue(null);
  const response = await GET(new Request(url("2026-11-02")), ctx("2026-11-02"));
  expect((await response.json()).checkIn).toBeNull();
});

it("asks for prompts on a fresh day", async () => {
  m.readCheckIn.mockResolvedValue(null);
  const today = new Date().toISOString().slice(0, 10);
  await GET(new Request(url(today)), ctx(today));
  expect(m.readPromptHistory).toHaveBeenCalledWith("owner-1", today);
});

it("refuses signed-out requests and bad dates", async () => {
  m.session.mockResolvedValueOnce(null);
  expect((await GET(new Request(url("2026-11-01")), ctx("2026-11-01"))).status).toBe(401);
  expect((await GET(new Request(url("2026-02-30")), ctx("2026-02-30"))).status).toBe(400);
  expect((await put("nope", { answers: {} })).status).toBe(400);
  expect(m.readCheckIn).not.toHaveBeenCalled();
  expect(m.saveCheckIn).not.toHaveBeenCalled();
});

it("answers 503 when the session store is down", async () => {
  m.session.mockRejectedValueOnce(new Error("db down"));
  expect((await GET(new Request(url("2026-11-01")), ctx("2026-11-01"))).status).toBe(503);
});

it("creates a new day with 201 and edits with 200", async () => {
  m.saveCheckIn.mockResolvedValue({ ok: true, revision: "r2" });
  const answers = { f1: 4, f2: true, f3: { tags: ["travel"], note: "Long day" } };
  const created = await put("2026-11-01", { answers });
  expect(created.status).toBe(201);
  expect(await created.json()).toEqual({ date: "2026-11-01", revision: "r2" });
  expect(m.saveCheckIn).toHaveBeenLastCalledWith("owner-1", "2026-11-01", answers, undefined);
  expect(m.revalidatePath).toHaveBeenCalledWith("/home", "layout");

  const edited = await put("2026-11-01", { answers: { f1: null }, revision: "r2" });
  expect(edited.status).toBe(200);
  expect(m.saveCheckIn).toHaveBeenLastCalledWith("owner-1", "2026-11-01", { f1: null }, "r2");
});

it("passes validation messages through and turns stale edits into 409", async () => {
  m.saveCheckIn.mockResolvedValueOnce({ ok: false, message: "Energy: choose 1 to 5." });
  const invalid = await put("2026-11-01", { answers: { f1: 9 } });
  expect(invalid.status).toBe(400);
  expect((await invalid.json()).error).toBe("Energy: choose 1 to 5.");

  m.saveCheckIn.mockResolvedValueOnce({ ok: false, message: "This check-in changed in another tab.", conflict: true });
  expect((await put("2026-11-01", { answers: { f1: 3 }, revision: "old" })).status).toBe(409);
  expect(m.revalidatePath).not.toHaveBeenCalled();
});

it.each([
  ["not json", "{", 400],
  ["no answers", {}, 400],
  ["answers as a list", { answers: [1] }, 400],
  ["empty revision", { answers: {}, revision: "" }, 400],
  ["numeric revision", { answers: {}, revision: 3 }, 400],
  ["too large", { answers: { f1: "x".repeat(70_000) } }, 413],
])("rejects a bad body: %s", async (_, body, status) => {
  expect((await put("2026-11-01", body)).status).toBe(status);
  expect(m.saveCheckIn).not.toHaveBeenCalled();
});

it("only accepts JSON writes", async () => {
  const response = await put("2026-11-01", "answers=1", "application/x-www-form-urlencoded");
  expect(response.status).toBe(415);
  expect(m.saveCheckIn).not.toHaveBeenCalled();
});

it("refuses writes sent from another site", async () => {
  const headers = { "Content-Type": "application/json", Origin: "https://evil.example", "Sec-Fetch-Site": "cross-site" };
  const saved = await PUT(new Request(url("2026-11-01"), { method: "PUT", body: "{}", headers }), ctx("2026-11-01"));
  const cleared = await DELETE(new Request(url("2026-11-01", "?revision=r1"), { method: "DELETE", headers }), ctx("2026-11-01"));
  expect([saved.status, cleared.status]).toEqual([403, 403]);
  expect(m.session).not.toHaveBeenCalled();
  expect(m.saveCheckIn).not.toHaveBeenCalled();
  expect(m.clearCheckIn).not.toHaveBeenCalled();
});

it("hides database errors", async () => {
  m.saveCheckIn.mockRejectedValueOnce(new Error("secret detail"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const response = await put("2026-11-01", { answers: { f1: 3 } });
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("secret");
  log.mockRestore();
});

it("clears a day only with the current revision", async () => {
  const del = (query: string) => DELETE(new Request(url("2026-11-01", query), { method: "DELETE" }), ctx("2026-11-01"));
  expect((await del("")).status).toBe(400);
  m.clearCheckIn.mockResolvedValueOnce(false);
  expect((await del("?revision=old")).status).toBe(409);
  m.clearCheckIn.mockResolvedValueOnce(true);
  const cleared = await del("?revision=r2");
  expect(cleared.status).toBe(200);
  expect(await cleared.json()).toEqual({ date: "2026-11-01", cleared: true });
  expect(m.clearCheckIn).toHaveBeenLastCalledWith("owner-1", "2026-11-01", "r2");
});
