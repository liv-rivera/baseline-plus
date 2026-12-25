import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  session: vi.fn(),
  listEventPlans: vi.fn(),
  addEventPlan: vi.fn(),
  updateEventPlan: vi.fn(),
  reviewEventPlan: vi.fn(),
  deleteEventPlan: vi.fn(),
}));
vi.mock("@/lib/auth-session", () => ({ getRequestSession: m.session }));
vi.mock("@/lib/eventPlansRepository", () => ({
  listEventPlans: m.listEventPlans,
  addEventPlan: m.addEventPlan,
  updateEventPlan: m.updateEventPlan,
  reviewEventPlan: m.reviewEventPlan,
  deleteEventPlan: m.deleteEventPlan,
}));
import { DELETE, PUT } from "./[id]/route";
import { PUT as review } from "./[id]/review/route";
import { GET, POST } from "./route";

const details = { name: "Lake ride", date: "2027-05-02", startTime: null, place: "", plan: { heat: "Ice" } };
const request = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/events", {
    method,
    headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const context = { params: Promise.resolve({ id: "e1" }) };
const writes = [
  ["add", (headers = {}) => POST(request("POST", details, headers))],
  ["change", (headers = {}) => PUT(request("PUT", details, headers), context)],
  ["review", (headers = {}) => review(request("PUT", { outcome: "sat_out", nextTime: "" }, headers), context)],
  ["delete", (headers = {}) => DELETE(request("DELETE", undefined, headers), context)],
] as const;
const changes = [m.addEventPlan, m.updateEventPlan, m.reviewEventPlan, m.deleteEventPlan];

beforeEach(() => {
  for (const fn of Object.values(m)) fn.mockReset();
  m.session.mockResolvedValue({ user: { id: "owner-1" } });
  m.listEventPlans.mockResolvedValue([]);
  m.addEventPlan.mockResolvedValue("e1");
  for (const fn of [m.updateEventPlan, m.reviewEventPlan, m.deleteEventPlan]) fn.mockResolvedValue(true);
});

it("needs a session for everything", async () => {
  m.session.mockResolvedValue(null);
  expect((await GET(request("GET"))).status).toBe(401);
  for (const [, write] of writes) expect((await write()).status).toBe(401);
  for (const change of changes) expect(change).not.toHaveBeenCalled();
});

it("refuses writes from another site", async () => {
  for (const [, write] of writes)
    expect((await write({ Origin: "https://elsewhere.example", "Sec-Fetch-Site": "cross-site" })).status).toBe(403);
  for (const change of changes) expect(change).not.toHaveBeenCalled();
});

it("lists the owner's events with what the form asks", async () => {
  const response = await GET(request("GET"));
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(Object.keys(await response.json())).toEqual(["events", "parts", "outcomes", "safetyNote", "limits"]);
  expect(m.listEventPlans).toHaveBeenCalledWith("owner-1");
});

it("saves for the owner and answers with the new list", async () => {
  const added = await writes[0][1]();
  expect(added.status).toBe(201);
  expect(await added.json()).toMatchObject({ id: "e1", message: "Plan saved.", events: [] });
  expect(m.addEventPlan).toHaveBeenCalledWith("owner-1", details);
  expect((await writes[1][1]()).status).toBe(200);
  expect(m.updateEventPlan).toHaveBeenCalledWith("owner-1", "e1", details);
  expect((await (await writes[2][1]()).json()).message).toContain("fine call");
  expect(m.reviewEventPlan).toHaveBeenCalledWith("owner-1", "e1", { outcome: "sat_out", nextTime: "" });
});

it("says so when the event is gone or there's no room", async () => {
  m.addEventPlan.mockResolvedValue(null);
  for (const fn of [m.updateEventPlan, m.reviewEventPlan, m.deleteEventPlan]) fn.mockResolvedValue(false);
  expect((await Promise.all(writes.map(([, write]) => write()))).map(({ status }) => status)).toEqual([400, 404, 404, 404]);
});

it("keeps what was written out of errors and logs", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    for (const change of changes) change.mockRejectedValue(new Error("private plan"));
    for (const [, write] of writes) {
      const response = await write();
      expect(response.status).toBe(503);
      expect(await response.text()).not.toContain("private plan");
    }
    expect(JSON.stringify(log.mock.calls)).not.toContain("private plan");
  } finally {
    log.mockRestore();
  }
});
