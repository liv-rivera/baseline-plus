import { beforeEach, expect, it, vi } from "vitest";

// The routes behind the phone app's settings screens.
const m = vi.hoisted(() => ({
  session: vi.fn(),
  readAboutYou: vi.fn(),
  saveAboutYou: vi.fn(),
  readCoachNotes: vi.fn(),
  saveCoachNotes: vi.fn(),
  readAnalysisInput: vi.fn(),
  readUsageChoice: vi.fn(),
  saveUsageChoice: vi.fn(),
  deleteAllRecords: vi.fn(),
  listConnections: vi.fn(),
  syncConnection: vi.fn(),
  disconnect: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth-session", () => ({ getRequestSession: m.session }));
vi.mock("@/lib/database", () => ({ getDatabasePool: vi.fn() }));
vi.mock("@/lib/aboutYouRepository", () => ({ readAboutYou: m.readAboutYou, saveAboutYou: m.saveAboutYou }));
vi.mock("@/lib/coachNotesRepository", () => ({ readCoachNotes: m.readCoachNotes, saveCoachNotes: m.saveCoachNotes }));
vi.mock("@/lib/analysis/analysisResults", () => ({
  readAnalysisInput: m.readAnalysisInput,
  readAnalyses: async () => ({ flares: { status: "collecting", days: 0 } }),
}));
vi.mock("@/lib/usageCounts", () => ({ readUsageChoice: m.readUsageChoice, saveUsageChoice: m.saveUsageChoice }));
vi.mock("@/lib/deleteAllData", async (original) => ({
  ...(await original<object>()),
  deleteAllRecords: m.deleteAllRecords,
}));
vi.mock("@/lib/deviceSync/oura", () => ({ ouraConfigured: () => true }));
vi.mock("@/lib/deviceSync/secrets", () => ({ canStoreSecrets: () => true }));
vi.mock("@/lib/deviceSync/sync", () => ({
  listConnections: m.listConnections,
  syncConnection: m.syncConnection,
  disconnect: m.disconnect,
}));
import * as aboutYou from "./about-you/route";
import * as coachNotes from "./coach-notes/route";
import * as connections from "./connections/route";
import * as connection from "./connections/[provider]/route";
import * as plan from "./plan/route";
import * as records from "./records/route";
import * as usage from "./usage/choice/route";

const request = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api", {
    method,
    headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const on = (provider: string) => ({ params: Promise.resolve({ provider }) });
const answers = {
  birthYear: 1994,
  conditions: ["pots"],
  otherConditions: " Raynaud's ",
  goals: [],
  activities: ["yoga"],
  exerciseFrequency: null,
};
const notes = { on: true, affects: "Dizzy", limits: "", helps: "", include: ["conditions"] };

type Headers = Record<string, string>;
const writes: [string, (headers?: Headers) => Promise<Response>, keyof typeof m][] = [
  ["about you", (headers) => aboutYou.PUT(request("PUT", answers, headers)), "saveAboutYou"],
  ["coach notes", (headers) => coachNotes.PUT(request("PUT", notes, headers)), "saveCoachNotes"],
  ["usage choice", (headers) => usage.PUT(request("PUT", { on: false }, headers)), "saveUsageChoice"],
  ["delete all", (headers) => records.DELETE(request("DELETE", { confirm: "DELETE" }, headers)), "deleteAllRecords"],
  ["sync", (headers) => connection.POST(request("POST", undefined, headers), on("oura")), "syncConnection"],
  ["disconnect", (headers) => connection.DELETE(request("DELETE", undefined, headers), on("oura")), "disconnect"],
];
const reads: [string, () => Promise<Response>][] = [
  ["about you", () => aboutYou.GET(request("GET"))],
  ["coach notes", () => coachNotes.GET(request("GET"))],
  ["usage choice", () => usage.GET(request("GET"))],
  ["connections", () => connections.GET(request("GET"))],
  ["plan", () => plan.GET(request("GET"))],
];

beforeEach(() => {
  for (const fn of Object.values(m)) fn.mockReset();
  m.session.mockResolvedValue({ user: { id: "owner-1" } });
  m.readAboutYou.mockResolvedValue(answers);
  m.readCoachNotes.mockResolvedValue(notes);
  m.readAnalysisInput.mockResolvedValue({ metrics: [], checkIns: [], vitals: [], workouts: [] });
  m.readUsageChoice.mockResolvedValue(true);
  m.deleteAllRecords.mockResolvedValue({ days: 1 });
  m.listConnections.mockResolvedValue([]);
  m.syncConnection.mockResolvedValue({ provider: "oura", changedDays: 2, error: null });
});

it.each(writes)("%s: refuses signed-out and cross-site requests", async (_, send, change) => {
  m.session.mockResolvedValueOnce(null);
  expect((await send()).status).toBe(401);
  expect((await send({ "Sec-Fetch-Site": "cross-site" })).status).toBe(403);
  expect(m[change]).not.toHaveBeenCalled();
});

it.each(writes)("%s: changes the signed-in owner's own and hides database errors", async (_, send, change) => {
  const good = await send();
  expect(good.status).toBe(200);
  expect(good.headers.get("Cache-Control")).toBe("private, no-store");
  expect(m[change].mock.calls[0][0]).toBe("owner-1");
  m[change].mockRejectedValueOnce(new Error("secret"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const failed = await send();
  expect(failed.status).toBe(503);
  expect(await failed.text()).not.toContain("secret");
  log.mockRestore();
});

it.each(reads)("%s: only answers someone signed in", async (_, read) => {
  expect((await read()).status).toBe(200);
  m.session.mockResolvedValueOnce(null);
  expect((await read()).status).toBe(401);
});

it("reads and saves About you with its choices", async () => {
  const body = await (await aboutYou.GET(request("GET"))).json();
  expect(body.answers.birthYear).toBe(1994);
  expect(body.choices.conditions[0]).toHaveProperty("label");
  await aboutYou.PUT(request("PUT", answers));
  expect(m.saveAboutYou).toHaveBeenCalledWith("owner-1", { ...answers, otherConditions: "Raynaud's" });
});

it.each([
  [{ ...answers, birthYear: 2020 }],
  [{ ...answers, conditions: ["nope"] }],
  [{ ...answers, goals: "event" }],
  [{ conditions: [] }],
])("refuses answers that aren't complete or on the lists: %j", async (body) => {
  expect((await aboutYou.PUT(request("PUT", body))).status).toBe(400);
  expect(m.saveAboutYou).not.toHaveBeenCalled();
});

it("needs a yes or no for usage counts", async () => {
  expect((await usage.PUT(request("PUT", { on: "off" }))).status).toBe(400);
  expect((await (await usage.PUT(request("PUT", { on: false }))).json()).message).toMatch(/are off/);
  expect(m.saveUsageChoice).toHaveBeenLastCalledWith("owner-1", false);
});

it("deletes nothing until DELETE is typed", async () => {
  expect((await records.DELETE(request("DELETE", { confirm: "delete" }))).status).toBe(400);
  expect((await records.DELETE(request("DELETE", {}))).status).toBe(400);
  expect(m.deleteAllRecords).not.toHaveBeenCalled();
  expect((await (await records.DELETE(request("DELETE", { confirm: "DELETE" }))).json()).message).toMatch(/^Deleted 1 day of/);
});

it("says why a device needs attention, in words", async () => {
  m.listConnections.mockResolvedValue([
    { provider: "oura", status: "reauthorization_required", lastSyncedAt: null, lastError: "reauthorize" },
  ]);
  const body = await (await connections.GET(request("GET"))).json();
  expect(body.ouraAvailable).toBe(true);
  expect(body.connections).toEqual([
    { provider: "oura", needsReconnect: true, lastSyncedAt: null, problem: expect.stringMatching(/Connect again/) },
  ]);
});

it("reports what a sync did, and refuses an unknown service", async () => {
  expect(await (await connection.POST(request("POST"), on("oura"))).json()).toEqual({
    ok: true,
    message: "Synced. 2 days were added or updated.",
  });
  m.syncConnection.mockResolvedValueOnce({ provider: "oura", changedDays: 0, error: "rate_limited" });
  expect(await (await connection.POST(request("POST"), on("oura"))).json()).toMatchObject({ ok: false });
  expect((await connection.POST(request("POST"), on("strava"))).status).toBe(404);
  expect((await connection.DELETE(request("DELETE"), on("strava"))).status).toBe(404);
});

it("reads no records for a coach's or doctor's notes until they're on", async () => {
  m.readCoachNotes.mockResolvedValueOnce({ ...notes, on: false });
  expect((await (await coachNotes.GET(request("GET"))).json()).conditions).toEqual([]);
  expect(m.readAboutYou).not.toHaveBeenCalled();
  expect(m.readAnalysisInput).not.toHaveBeenCalled();
  expect((await (await coachNotes.GET(request("GET"))).json()).conditions[0]).toBe("POTS");
});

it("refuses notes for a coach or doctor with a part missing", async () => {
  expect((await coachNotes.PUT(request("PUT", { on: true }))).status).toBe(400);
  expect(m.saveCoachNotes).not.toHaveBeenCalled();
});
