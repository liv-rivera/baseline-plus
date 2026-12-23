import { afterEach, beforeEach, expect, it, vi } from "vitest";
const { add, full, within, send } = vi.hoisted(() => ({ add: vi.fn(), full: vi.fn(), within: vi.fn(), send: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" }) }));
vi.mock("@/lib/accountEmail", () => ({ sendAccountEmail: send }));
vi.mock("@/lib/database", () => ({ getDatabasePool: vi.fn() }));
vi.mock("@/lib/betaRequests", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/betaRequests")>()),
  addRequest: add,
  withinRequestLimit: within,
}));
vi.mock("@/lib/betaSpots", () => ({ isBetaFull: full }));
import { requestAccess } from "./requestAccess";

const initial = { ok: false, message: "", email: "", note: "", iphone: false };
const ask = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return requestAccess(initial, data);
};

beforeEach(() => {
  vi.stubEnv("BASELINE_OWNER_EMAIL", "owner@example.test");
  vi.stubEnv("BETTER_AUTH_URL", "https://baseline.example.test");
  add.mockReset().mockResolvedValue("new");
  full.mockReset().mockResolvedValue(false);
  within.mockReset().mockResolvedValue(true);
  send.mockReset().mockResolvedValue(undefined);
});
afterEach(() => vi.unstubAllEnvs());

it("saves a request and emails the owner a link to answer it", async () => {
  expect(await ask({ email: " Sam@Example.test ", note: "Trail runs", iphone: "yes" })).toMatchObject({ ok: true, email: "sam@example.test" });
  expect(within).toHaveBeenCalledWith("203.0.113.5");
  expect(add).toHaveBeenCalledWith("sam@example.test", "Trail runs", true);
  expect(send).toHaveBeenCalledWith("request", "owner@example.test", "https://baseline.example.test/home/settings/invites");
});

it("gives a repeat the same answer without another email", async () => {
  const first = await ask({ email: "sam@example.test" });
  add.mockResolvedValueOnce("existing");
  expect(await ask({ email: "sam@example.test" })).toEqual(first);
  expect(send).toHaveBeenCalledTimes(1);
});

it("saves the request and says it joined the waitlist when the beta is full", async () => {
  full.mockResolvedValue(true);
  expect(await ask({ email: "sam@example.test" })).toMatchObject({ ok: true, waitlist: true });
  expect(add).toHaveBeenCalledTimes(1);
  add.mockResolvedValueOnce("existing");
  expect(await ask({ email: "sam@example.test" })).toMatchObject({ ok: true, waitlist: true });
});

it("treats the owner's address like any other, so the form doesn't reveal it", async () => {
  expect((await ask({ email: "owner@example.test" })).ok).toBe(true);
  expect(add).toHaveBeenCalledWith("owner@example.test", "", false);
});

it("keeps what was typed when something is wrong", async () => {
  expect(await ask({ email: "sam@localhost", note: "Trail runs" })).toMatchObject({ ok: false, email: "sam@localhost", note: "Trail runs" });
  within.mockResolvedValueOnce(false);
  expect((await ask({ email: "sam@example.test" })).message).toContain("Wait a minute");
  add.mockResolvedValueOnce("full");
  expect((await ask({ email: "sam@example.test" })).message).toContain("tomorrow");
  add.mockRejectedValueOnce(new Error("down"));
  expect((await ask({ email: "sam@example.test" })).ok).toBe(false);
  expect(send).not.toHaveBeenCalled();
});

it("quietly drops bots and says so when registration is closed", async () => {
  expect((await ask({ email: "bot@example.test", website: "x" })).ok).toBe(true);
  vi.stubEnv("BASELINE_OWNER_EMAIL", "");
  expect((await ask({ email: "sam@example.test" })).ok).toBe(false);
  expect(add).not.toHaveBeenCalled();
});

it("still counts the request when the owner's email fails", async () => {
  send.mockRejectedValueOnce(new Error("nope"));
  vi.spyOn(console, "error").mockImplementationOnce(() => {});
  expect((await ask({ email: "sam@example.test" })).ok).toBe(true);
});
