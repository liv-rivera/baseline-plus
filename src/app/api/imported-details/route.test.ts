import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ session: vi.fn(), symptoms: vi.fn(), workouts: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth-session", () => ({ getRequestSession: mocks.session }));
vi.mock("@/lib/importedDetails", () => ({ saveImportedSymptoms: mocks.symptoms, saveImportedWorkouts: mocks.workouts }));
import { POST } from "./route";

const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new Request("http://localhost/api/imported-details", {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json", ...headers },
    }),
  );
const symptom = { date: "2026-11-02", symptom: "Dizziness", severity: 3 };
const workout = { date: "2026-11-02", startedAt: "2026-11-02T17:00:00.000Z", name: "Run", minutes: 32 };

beforeEach(() => {
  mocks.session.mockReset().mockResolvedValue({ user: { id: "owner-1" } });
  mocks.symptoms.mockReset().mockImplementation(async (_owner, list) => list.length);
  mocks.workouts.mockReset().mockImplementation(async (_owner, list) => list.length);
});

it("passes on a workout's distance and heart rate", async () => {
  const run = { ...workout, distanceMeters: 5000, averageHeartRate: 151.3 };
  expect((await post({ workouts: [run] })).status).toBe(201);
  expect(mocks.workouts).toHaveBeenCalledWith("owner-1", [run]);
});

it("saves symptoms and workouts for the signed-in owner", async () => {
  const response = await post(
    { symptoms: [symptom, { ...symptom, symptom: "Nausea", severity: null }], workouts: [workout] },
    { "X-Baseline-Preview-Owner": "owner-1" },
  );
  expect(response.status).toBe(201);
  expect(await response.json()).toEqual({ symptoms: 2, workouts: 1 });
  expect(mocks.workouts).toHaveBeenCalledWith("owner-1", [workout]);
});

it("refuses signed-out, switched-account, cross-site and non-JSON requests", async () => {
  mocks.session.mockResolvedValueOnce(null);
  expect((await post({ symptoms: [symptom] })).status).toBe(401);
  expect((await post({ symptoms: [symptom] }, { "X-Baseline-Preview-Owner": "owner-2" })).status).toBe(409);
  expect((await post({ symptoms: [symptom] }, { Origin: "https://evil.example", "Sec-Fetch-Site": "cross-site" })).status).toBe(403);
  expect((await post({ symptoms: [symptom] }, { "Content-Type": "text/plain" })).status).toBe(415);
  expect(mocks.symptoms).not.toHaveBeenCalled();
});

it.each([
  [[]],
  [{ symptoms: "Dizziness" }],
  [{ symptoms: [{ ...symptom, symptom: "Made up" }] }],
  [{ symptoms: [{ ...symptom, severity: 6 }] }],
  [{ symptoms: [{ ...symptom, date: "2026-02-30" }] }],
  [{ symptoms: [symptom, symptom] }],
  [{ workouts: [{ ...workout, minutes: 0 }] }],
  [{ workouts: [{ ...workout, name: " " }] }],
  [{ workouts: [{ ...workout, averageHeartRate: 400 }] }],
  [{ workouts: [{ ...workout, distanceMeters: "5000" }] }],
  [{ workouts: [{ ...workout, startedAt: "2026-11-09T17:00:00.000Z" }] }],
  [{ symptoms: [symptom], workouts: [{ ...workout, minutes: "32" }] }],
])("saves nothing when any item is invalid %#", async (body) => {
  expect((await post(body)).status).toBe(400);
  expect(mocks.symptoms).not.toHaveBeenCalled();
  expect(mocks.workouts).not.toHaveBeenCalled();
});

it("hides database errors", async () => {
  mocks.symptoms.mockRejectedValueOnce(new Error("secret detail"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const response = await post({ symptoms: [symptom] });
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("secret");
  log.mockRestore();
});
