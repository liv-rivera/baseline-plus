import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  session: vi.fn(),
  listCheckInFields: vi.fn(),
  addCheckInField: vi.fn(),
  reorderCheckInFields: vi.fn(),
  setCheckInFieldRetired: vi.fn(),
  applyCheckInPreset: vi.fn(),
  updateCheckInField: vi.fn(),
  deleteCheckInField: vi.fn(),
  countFieldAnswers: vi.fn(),
  revalidatePath: vi.fn(),
  refreshAnalysesSoon: vi.fn(),
}));
vi.mock("@/lib/auth-session", () => ({ getRequestSession: m.session }));
vi.mock("@/lib/checkIns", () => ({
  listCheckInFields: m.listCheckInFields,
  addCheckInField: m.addCheckInField,
  reorderCheckInFields: m.reorderCheckInFields,
  setCheckInFieldRetired: m.setCheckInFieldRetired,
  applyCheckInPreset: m.applyCheckInPreset,
  updateCheckInField: m.updateCheckInField,
  deleteCheckInField: m.deleteCheckInField,
  countFieldAnswers: m.countFieldAnswers,
}));
vi.mock("@/lib/analysis/analysisResults", () => ({ refreshAnalysesSoon: m.refreshAnalysesSoon }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidatePath }));
import { POST as addSet } from "../starter-sets/route";
import { DELETE as deleteField, GET as countAnswers, PUT as setHidden } from "./[id]/route";
import { GET, POST, PUT } from "./route";

const request = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/check-ins/fields", {
    method,
    headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const hide = (id: string, body: unknown, headers = {}) =>
  setHidden(request("PUT", body, headers), { params: Promise.resolve({ id }) });

const remove = (id: string, headers = {}) =>
  deleteField(request("DELETE", undefined, headers), { params: Promise.resolve({ id }) });

/** Every write, with a body it accepts. */
const writes = [
  ["add", (headers = {}) => POST(request("POST", { label: "Nausea", kind: "score" }, headers))],
  ["order", (headers = {}) => PUT(request("PUT", { order: ["f1", "f2"] }, headers))],
  ["hide", (headers = {}) => hide("f1", { hidden: true }, headers)],
  ["rename", (headers = {}) => hide("f1", { label: "Pep" }, headers)],
  ["starter set", (headers = {}) => addSet(request("POST", { id: "pots" }, headers))],
] as const;
const changes = [m.addCheckInField, m.reorderCheckInFields, m.setCheckInFieldRetired, m.applyCheckInPreset, m.updateCheckInField];

beforeEach(() => {
  for (const fn of Object.values(m)) fn.mockReset();
  m.session.mockResolvedValue({ user: { id: "owner-1" } });
  m.listCheckInFields.mockResolvedValue([
    { id: "f1", label: "Energy", kind: "score", scoreLabels: ["1", "2", "3", "4", "5"], retired: false },
    { id: "f2", label: "dizziness", kind: "score", retired: false },
    { id: "f3", label: "Brain fog", kind: "score", retired: true },
  ]);
  m.addCheckInField.mockResolvedValue({ ok: true, field: { id: "f4", label: "Nausea" } });
  m.reorderCheckInFields.mockResolvedValue(true);
  m.setCheckInFieldRetired.mockResolvedValue({ ok: true, field: { id: "f1", label: "Energy" } });
  m.updateCheckInField.mockResolvedValue({ ok: true, field: { id: "f1", label: "Pep" } });
  m.deleteCheckInField.mockResolvedValue(true);
  m.countFieldAnswers.mockResolvedValue(12);
  m.applyCheckInPreset.mockResolvedValue({ ok: true, added: ["Salt"], restored: ["Brain fog"], skipped: ["Dizziness"] });
});

it("lists shown and hidden questions, and what each starter set would add", async () => {
  const response = await GET(request("GET"));
  expect(response.status).toBe(200);
  const body = await response.json();
  expect(body.fields.map((f: { id: string }) => f.id)).toEqual(["f1", "f2"]);
  expect(body.hidden.map((f: { id: string }) => f.id)).toEqual(["f3"]);
  const pots = body.starterSets.find((set: { id: string }) => set.id === "pots");
  expect(pots.adds).toContain("Brain fog");
  expect(pots.adds).not.toContain("Dizziness");
  expect(m.listCheckInFields).toHaveBeenCalledWith("owner-1", { includeRetired: true });
});

it("adds a question, with a unit only for numbers", async () => {
  const response = await POST(request("POST", { label: "Nausea", kind: "score", unit: "mg" }));
  expect(response.status).toBe(201);
  expect(await response.json()).toMatchObject({ message: "Added Nausea.", fields: [{ id: "f1" }, { id: "f2" }] });
  expect(m.addCheckInField).toHaveBeenCalledWith("owner-1", { label: "Nausea", kind: "score", unit: null });
  await POST(request("POST", { label: "Water", kind: "number", unit: " cups " }));
  expect(m.addCheckInField).toHaveBeenLastCalledWith("owner-1", { label: "Water", kind: "number", unit: "cups" });
  expect(m.refreshAnalysesSoon).toHaveBeenCalledWith("owner-1");
});

it.each([
  [{ kind: "score" }],
  [{ label: "More notes", kind: "notes" }],
  [{ label: "Nausea", kind: "slider" }],
  [{ label: "Water", kind: "number", unit: 5 }],
  [["Nausea"]],
])("refuses a bad question: %j", async (body) => {
  expect((await POST(request("POST", body))).status).toBe(400);
  expect(m.addCheckInField).not.toHaveBeenCalled();
});

it("passes on why a question can't be added", async () => {
  m.addCheckInField.mockResolvedValueOnce({ ok: false, message: "That name is already on your check-in." });
  const response = await POST(request("POST", { label: "Energy", kind: "score" }));
  expect(response.status).toBe(400);
  expect((await response.json()).error).toBe("That name is already on your check-in.");
  expect(m.revalidatePath).not.toHaveBeenCalled();
});

it("saves an order, and answers 409 when the questions changed meanwhile", async () => {
  expect((await PUT(request("PUT", { order: ["f2", "f1"] }))).status).toBe(200);
  expect(m.reorderCheckInFields).toHaveBeenCalledWith("owner-1", ["f2", "f1"]);
  m.reorderCheckInFields.mockResolvedValueOnce(false);
  expect((await PUT(request("PUT", { order: ["f1"] }))).status).toBe(409);
  expect((await PUT(request("PUT", { order: "f1" }))).status).toBe(400);
});

it("hides a question and shows it again", async () => {
  expect((await (await hide("f1", { hidden: true })).json()).message).toBe("Energy is hidden. Its answers are kept.");
  expect(m.setCheckInFieldRetired).toHaveBeenLastCalledWith("owner-1", "f1", true);
  expect((await (await hide("f1", { hidden: false })).json()).message).toBe("Energy is back on your check-in.");
  expect(m.setCheckInFieldRetired).toHaveBeenLastCalledWith("owner-1", "f1", false);
  expect((await hide("f1", { hidden: "yes" })).status).toBe(400);
});

it("answers 404 for a question that isn't this owner's", async () => {
  expect((await hide("someone-elses", { hidden: true })).status).toBe(404);
  expect(m.setCheckInFieldRetired).not.toHaveBeenCalled();
});

it("renames a question, and passes on why it can't", async () => {
  expect((await (await hide("f1", { label: "Pep" })).json()).message).toBe("Renamed to Pep.");
  expect(m.updateCheckInField).toHaveBeenLastCalledWith("owner-1", "f1", { label: "Pep", scoreLabels: undefined });
  m.updateCheckInField.mockResolvedValueOnce({ ok: false, message: "That name is taken." });
  const refused = await hide("f1", { label: "dizziness" });
  expect(refused.status).toBe(400);
  expect((await refused.json()).error).toBe("That name is taken.");
});

it("saves descriptions, only for a question that has them", async () => {
  const scoreLabels = ["a", "b", "c", "d", "e"];
  expect((await (await hide("f1", { scoreLabels })).json()).message).toBe("Saved the descriptions for Pep.");
  expect(m.updateCheckInField).toHaveBeenLastCalledWith("owner-1", "f1", { label: undefined, scoreLabels });
  expect((await (await hide("f1", { label: "Pep", scoreLabels })).json()).message).toBe("Saved Pep.");
  expect((await hide("f2", { scoreLabels })).status).toBe(400);
  expect((await hide("f1", { scoreLabels: "a" })).status).toBe(400);
  expect((await hide("f1", { scoreLabels: [1, 2] })).status).toBe(400);
});

it("saves or removes a daily goal, only for fluids", async () => {
  m.listCheckInFields.mockResolvedValue([
    { id: "f1", label: "Energy", kind: "score", unit: null, retired: false },
    { id: "w", label: "Water", kind: "number", unit: "oz", retired: false },
  ]);
  m.updateCheckInField.mockResolvedValue({ ok: true, field: { id: "w", label: "Water" } });
  expect((await (await hide("w", { goal: 2, unit: "L" })).json()).message).toBe("Saved the daily goal for Water.");
  expect(m.updateCheckInField).toHaveBeenLastCalledWith("owner-1", "w", { goal: 67.63 });
  expect((await (await hide("w", { goal: null })).json()).message).toBe("Water has no daily goal now.");
  expect(m.updateCheckInField).toHaveBeenLastCalledWith("owner-1", "w", { goal: null });
  expect((await (await hide("w", { goal: 64, label: "Water" })).json()).message).toBe("Saved Water.");
  m.updateCheckInField.mockClear();
  expect((await hide("w", { goal: 0 })).status).toBe(400);
  expect((await hide("f1", { goal: 64 })).status).toBe(400);
  expect(m.updateCheckInField).not.toHaveBeenCalled();
});

it("hides or edits, never both at once", async () => {
  expect((await hide("f1", {})).status).toBe(400);
  expect((await hide("f1", { hidden: true, label: "Pep" })).status).toBe(400);
  expect((await hide("f1", { label: 5 })).status).toBe(400);
  expect(m.setCheckInFieldRetired).not.toHaveBeenCalled();
  expect(m.updateCheckInField).not.toHaveBeenCalled();
});

it("counts a question's answers, then deletes it with them", async () => {
  const counted = await countAnswers(request("GET"), { params: Promise.resolve({ id: "f3" }) });
  expect(await counted.json()).toEqual({ answerDays: 12 });
  expect((await (await remove("f3")).json()).message).toBe("Brain fog and its answers are deleted.");
  expect(m.deleteCheckInField).toHaveBeenCalledWith("owner-1", "f3");
  m.deleteCheckInField.mockResolvedValueOnce(false);
  expect((await remove("f1")).status).toBe(400);
});

it("deletes nothing for a stranger, another site or a question that isn't theirs", async () => {
  expect((await remove("f3", { "Sec-Fetch-Site": "cross-site" })).status).toBe(403);
  expect((await remove("someone-elses")).status).toBe(404);
  m.session.mockResolvedValueOnce(null);
  expect((await remove("f3")).status).toBe(401);
  expect(m.deleteCheckInField).not.toHaveBeenCalled();
});

it("adds a starter set and says what happened", async () => {
  const response = await addSet(request("POST", { id: "pots" }));
  expect((await response.json()).message).toBe("Added Salt. Brought back Brain fog. You already had Dizziness.");
  m.applyCheckInPreset.mockResolvedValueOnce({ ok: false, message: "Unknown starter set." });
  expect((await addSet(request("POST", { id: "nope" }))).status).toBe(400);
});

it.each(writes)("%s: refuses signed-out, cross-site and non-JSON requests", async (_, send) => {
  m.session.mockResolvedValueOnce(null);
  expect((await send()).status).toBe(401);
  expect((await send({ "Sec-Fetch-Site": "cross-site" })).status).toBe(403);
  expect((await send({ "Content-Type": "text/plain" })).status).toBe(415);
  for (const change of changes) expect(change).not.toHaveBeenCalled();
});

it.each(writes)("%s: hides database errors", async (_, send) => {
  for (const change of changes) change.mockRejectedValueOnce(new Error("secret"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const response = await send();
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("secret");
  log.mockRestore();
});
