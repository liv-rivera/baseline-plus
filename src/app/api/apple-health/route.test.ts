import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  connectAppleHealth: vi.fn(),
  disconnectAppleHealth: vi.fn(),
  saveAppleHealth: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/auth-session", () => ({ getRequestSession: mocks.session }));
vi.mock("@/lib/deviceSync/appleHealth", () => mocks);
import { DELETE, POST, PUT } from "./route";

const request = (method: string, body?: unknown, headers: Record<string, string> = { "Content-Type": "application/json" }) =>
  new Request("http://localhost/api/apple-health", { method, body: body === undefined ? undefined : JSON.stringify(body), headers });

const day = { date: "2026-12-10", steps: 8000, moveCalories: 400, restMinutes: null, breatheMinutes: null };
const vitals = { date: "2026-12-10", hrv: 45.5, restingHeartRate: null, highHeartRateAlerts: 2 };
const workout = { date: "2026-12-10", startedAt: "2026-12-10T17:00:00.000Z", name: "Run", minutes: 42 };
const batch = { days: [day], vitals: [vitals], workouts: [workout] };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.session.mockResolvedValue({ user: { id: "owner-1" } });
  mocks.saveAppleHealth.mockResolvedValue({ changedDays: 1 });
});

it("turns the sync on and off for the signed-in owner", async () => {
  const on = await PUT(request("PUT"));
  expect(await on.json()).toEqual({ connected: true });
  expect(mocks.connectAppleHealth).toHaveBeenCalledWith("owner-1");
  const off = await DELETE(request("DELETE"));
  expect(await off.json()).toEqual({ connected: false });
  expect(mocks.disconnectAppleHealth).toHaveBeenCalledWith("owner-1");
});

it("saves valid days and refreshes the dashboard", async () => {
  const response = await POST(request("POST", { ...batch, extra: "ignored" }));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ changedDays: 1 });
  expect(mocks.saveAppleHealth).toHaveBeenCalledWith("owner-1", batch);
  expect(mocks.revalidatePath).toHaveBeenCalledWith("/home", "layout");
});

it("answers 409 once Apple Health is no longer connected", async () => {
  mocks.saveAppleHealth.mockResolvedValue(null);
  expect((await POST(request("POST", batch))).status).toBe(409);
  expect(mocks.revalidatePath).not.toHaveBeenCalled();
});

it.each([
  ["a missing list", { days: [day], vitals: [] }],
  ["the same day twice", { ...batch, days: [day, day] }],
  ["a made-up date", { ...batch, days: [{ ...day, date: "2026-02-30" }] }],
  ["negative steps", { ...batch, days: [{ ...day, steps: -1 }] }],
  ["part of a step", { ...batch, days: [{ ...day, steps: 1.5 }] }],
  ["more than a day of sleep", { ...batch, days: [{ ...day, restMinutes: 1441 }] }],
  ["a left-out total", { ...batch, days: [{ date: day.date, steps: 1 }] }],
  ["an impossible heart rate", { ...batch, vitals: [{ ...vitals, restingHeartRate: 900 }] }],
  ["no alerts counted as an alert", { ...batch, vitals: [{ ...vitals, highHeartRateAlerts: 0 }] }],
  ["a workout on another day", { ...batch, workouts: [{ ...workout, date: "2026-12-01" }] }],
  ["too many days", { ...batch, days: Array.from({ length: 401 }, () => day) }],
])("refuses %s", async (_, body) => {
  expect((await POST(request("POST", body))).status).toBe(400);
  expect(mocks.saveAppleHealth).not.toHaveBeenCalled();
});

it("only takes JSON, and only so much of it", async () => {
  expect((await POST(request("POST", batch, { "Content-Type": "text/plain" }))).status).toBe(415);
  expect((await POST(request("POST", { ...batch, padding: "x".repeat(1024 * 1024) }))).status).toBe(413);
  expect(mocks.saveAppleHealth).not.toHaveBeenCalled();
});

it.each([["PUT", PUT], ["DELETE", DELETE], ["POST", POST]] as const)(
  "%s refuses other sites and signed-out requests, and hides server errors",
  async (method, handler) => {
    const body = method === "POST" ? batch : undefined;
    const json = { "Content-Type": "application/json" };
    const elsewhere = await handler(request(method, body, { ...json, Origin: "https://evil.example", "Sec-Fetch-Site": "cross-site" }));
    expect(elsewhere.status).toBe(403);
    mocks.session.mockResolvedValueOnce(null);
    expect((await handler(request(method, body))).status).toBe(401);
    for (const call of [mocks.connectAppleHealth, mocks.disconnectAppleHealth, mocks.saveAppleHealth]) {
      expect(call).not.toHaveBeenCalled();
      call.mockRejectedValueOnce(new Error("private detail"));
    }
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const failed = await handler(request(method, body));
    expect(failed.status).toBe(503);
    expect(JSON.stringify([await failed.json(), logged.mock.calls])).not.toContain("private detail");
  },
);
