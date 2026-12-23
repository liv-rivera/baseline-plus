import { beforeEach, expect, it, vi } from "vitest";

const session = vi.fn();
const countUseSoon = vi.fn();
const countError = vi.fn();
vi.mock("@/lib/auth-session", () => ({ getRequestSession: () => session() }));
vi.mock("@/lib/usageCounts", () => ({
  countUseSoon: (...args: unknown[]) => countUseSoon(...args),
  countError: (...args: unknown[]) => countError(...args),
}));
const usage = await import("./route");
const errors = await import("./error/route");

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost:3000/api/usage", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  session.mockReset().mockResolvedValue({ user: { id: "user-1" } });
  countUseSoon.mockReset();
  countError.mockReset();
});

it("counts a known page for the signed-in person", async () => {
  expect((await usage.POST(post({ page: "journal" }))).status).toBe(204);
  expect(countUseSoon).toHaveBeenCalledWith("user-1", "journal");
});

it.each([{ page: "check_in" }, { page: "Dizziness 4" }, {}, null])("refuses anything else: %j", async (body) => {
  expect((await usage.POST(post(body))).status).toBe(400);
  expect(countUseSoon).not.toHaveBeenCalled();
});

it("needs a session and the app's own page", async () => {
  expect((await usage.POST(post({ page: "journal" }, { Origin: "https://evil.example", Host: "localhost:3000" }))).status).toBe(403);
  session.mockResolvedValue(null);
  expect((await usage.POST(post({ page: "journal" }))).status).toBe(401);
  expect((await errors.POST(post({ path: "/home" }))).status).toBe(401);
  expect(countUseSoon).not.toHaveBeenCalled();
  expect(countError).not.toHaveBeenCalled();
});

it("keeps only which page crashed, not who saw it or what they had open", async () => {
  expect((await errors.POST(post({ path: "/home/journal?date=2026-12-01", message: "secret" }))).status).toBe(204);
  expect((await errors.POST(post({ path: "/home/journal" }))).status).toBe(204);
  expect(countError.mock.calls).toEqual([
    ["/home", "Crashed in the browser"],
    ["/home/journal", "Crashed in the browser"],
  ]);
});
