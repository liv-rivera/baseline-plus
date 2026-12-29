import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  session: vi.fn(),
  about: vi.fn(),
  listWorkouts: vi.fn(),
  addWorkout: vi.fn(),
  updateWorkout: vi.fn(),
  deleteWorkout: vi.fn(),
  changeWorkouts: vi.fn(),
  copyWeekBefore: vi.fn(),
  connectCalendar: vi.fn(),
  disconnectCalendar: vi.fn(),
  saveCalendar: vi.fn(),
}));
vi.mock("@/lib/auth-session", () => ({ getRequestSession: m.session }));
vi.mock("@/lib/aboutYouRepository", () => ({ readAboutYou: m.about }));
vi.mock("@/lib/weekPlanRepository", () => ({
  listWorkouts: m.listWorkouts,
  addWorkout: m.addWorkout,
  updateWorkout: m.updateWorkout,
  deleteWorkout: m.deleteWorkout,
  changeWorkouts: m.changeWorkouts,
  copyWeekBefore: m.copyWeekBefore,
}));
vi.mock("@/lib/weekCalendarRepository", () => ({
  connectCalendar: m.connectCalendar,
  disconnectCalendar: m.disconnectCalendar,
  saveCalendar: m.saveCalendar,
}));
import { DELETE as disconnect, POST as sync, PUT as connect } from "./calendar/route";
import { PUT as change } from "./changes/route";
import { POST as copy } from "./copy/route";
import { GET } from "./route";
import { DELETE, PUT } from "./workouts/[id]/route";
import { POST } from "./workouts/route";

const FROM = "2026-12-28";
const id = "0b9c7a52-6a1e-4c53-9a1f-2f1d6f1f0a11";
const workout = { date: "2026-12-30", activity: "run", name: "", minutes: 45, hard: false };
const changes = [{ id, lighter: { title: "Rest", minutes: 0 } }];
const calendar = { today: "2026-12-29", workouts: [{ event: "a", ...workout }] };
const request = (method: string, body?: unknown, headers: Record<string, string> = {}, from = FROM) =>
  new Request(`http://localhost/api/week?from=${from}`, {
    method,
    headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const context = { params: Promise.resolve({ id }) };
const writes = [
  (headers = {}, from = FROM) => POST(request("POST", workout, headers, from)),
  (headers = {}, from = FROM) => PUT(request("PUT", workout, headers, from), context),
  (headers = {}, from = FROM) => DELETE(request("DELETE", undefined, headers, from), context),
  (headers = {}, from = FROM) => change(request("PUT", { changes }, headers, from)),
  (headers = {}, from = FROM) => copy(request("POST", undefined, headers, from)),
  (headers = {}, from = FROM) => sync(request("POST", calendar, headers, from)),
];
const repository = [m.addWorkout, m.updateWorkout, m.deleteWorkout, m.changeWorkouts, m.copyWeekBefore, m.saveCalendar];

beforeEach(() => {
  for (const fn of Object.values(m)) fn.mockReset();
  m.session.mockResolvedValue({ user: { id: "owner-1" } });
  m.about.mockResolvedValue({ conditions: ["me-cfs"] });
  m.listWorkouts.mockResolvedValue([]);
  for (const fn of repository) fn.mockResolvedValue(true);
});

it("needs a session for everything", async () => {
  m.session.mockResolvedValue(null);
  expect((await GET(request("GET"))).status).toBe(401);
  for (const write of writes) expect((await write()).status).toBe(401);
  for (const fn of repository) expect(fn).not.toHaveBeenCalled();
});

it("refuses writes from another site, and a week that isn't a date", async () => {
  for (const write of writes) {
    expect((await write({ Origin: "https://elsewhere.example", "Sec-Fetch-Site": "cross-site" })).status).toBe(403);
    expect((await write({}, "2026-13-01")).status).toBe(400);
  }
  for (const fn of repository) expect(fn).not.toHaveBeenCalled();
});

it("sends the owner's workouts, and whether to keep lighter versions shorter", async () => {
  const response = await GET(request("GET"));
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(await response.json()).toMatchObject({ from: FROM, workouts: [], crashProne: true });
  expect(m.listWorkouts).toHaveBeenCalledWith("owner-1", FROM);
});

it("saves for the owner and answers with the week", async () => {
  expect(await Promise.all(writes.map(async (write) => (await write()).status))).toEqual([201, 200, 200, 200, 200, 200]);
  expect(m.addWorkout).toHaveBeenCalledWith("owner-1", workout);
  expect(m.updateWorkout).toHaveBeenCalledWith("owner-1", id, workout);
  expect(m.deleteWorkout).toHaveBeenCalledWith("owner-1", id);
  expect(m.changeWorkouts).toHaveBeenCalledWith("owner-1", changes);
  expect(m.copyWeekBefore).toHaveBeenCalledWith("owner-1", FROM);
  expect(m.saveCalendar).toHaveBeenCalledWith("owner-1", "2026-12-29", [{ event: "a", ...workout }]);
});

it("says so when it can't be done", async () => {
  for (const fn of repository) fn.mockResolvedValue(false);
  expect(await Promise.all(writes.map(async (write) => (await write()).status))).toEqual([400, 404, 404, 409, 400, 409]);
});

it("keeps what was planned out of errors and logs", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    for (const fn of repository) fn.mockRejectedValue(new Error("private plan"));
    for (const write of writes) {
      const response = await write();
      expect(response.status).toBe(503);
      expect(await response.text()).not.toContain("private plan");
    }
    expect(JSON.stringify(log.mock.calls)).not.toContain("private plan");
  } finally {
    log.mockRestore();
  }
});

it("connects and disconnects a calendar for the owner only", async () => {
  expect((await connect(request("PUT"))).status).toBe(200);
  expect((await disconnect(request("DELETE", undefined, {}, "2026-12-29"))).status).toBe(200);
  expect(m.connectCalendar).toHaveBeenCalledWith("owner-1");
  expect(m.disconnectCalendar).toHaveBeenCalledWith("owner-1", "2026-12-29");
  const elsewhere = { Origin: "https://elsewhere.example", "Sec-Fetch-Site": "cross-site" };
  expect((await connect(request("PUT", undefined, elsewhere))).status).toBe(403);
  expect((await disconnect(request("DELETE", undefined, elsewhere))).status).toBe(403);
  m.session.mockResolvedValue(null);
  expect((await connect(request("PUT"))).status).toBe(401);
  expect((await disconnect(request("DELETE"))).status).toBe(401);
  expect(m.connectCalendar).toHaveBeenCalledTimes(1);
  expect(m.disconnectCalendar).toHaveBeenCalledTimes(1);
});
