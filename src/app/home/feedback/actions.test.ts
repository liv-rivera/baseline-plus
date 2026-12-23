import { afterEach, beforeEach, expect, it, vi } from "vitest";
const { session, within, deliver } = vi.hoisted(() => ({ session: vi.fn(), within: vi.fn(), deliver: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "user-agent": "Fixture browser" }) }));
vi.mock("@/lib/auth-session", () => ({ getRequestSession: session }));
vi.mock("@/lib/accountEmail", () => ({ deliver }));
vi.mock("@/lib/rateLimit", () => ({ withinRateLimit: within }));
vi.mock("@/lib/database", () => ({ getDatabasePool: vi.fn() }));
import { sendFeedback } from "./actions";

const send = (message: string, from = "/home/journal") => {
  const data = new FormData();
  data.set("message", message);
  data.set("from", from);
  return sendFeedback({ ok: false, error: "", message: "" }, data);
};

beforeEach(() => {
  vi.stubEnv("BASELINE_OWNER_EMAIL", "owner@example.test");
  session.mockReset().mockResolvedValue({ user: { id: "u1", email: "sam@example.test" } });
  within.mockReset().mockResolvedValue(true);
  deliver.mockReset().mockResolvedValue(undefined);
});
afterEach(() => vi.unstubAllEnvs());

it("emails the owner, with replies going to the person", async () => {
  expect(await send(" The chart is blank \n on my phone ")).toEqual({ ok: true, error: "", message: "" });
  const [to, email] = deliver.mock.calls[0];
  expect(to).toBe("owner@example.test");
  expect(email).toMatchObject({ subject: "Baseline+ feedback from sam@example.test", replyTo: "sam@example.test" });
  expect(email.text).toMatch(/^The chart is blank \n on my phone\n/);
  expect(email.text).toContain("Page: /home/journal\nBrowser: Fixture browser");
});

it("ignores a page that isn't ours", async () => {
  await send("Hi", "https://elsewhere.example/home");
  expect(deliver.mock.calls[0][1].text).toContain("Page: unknown");
});

it("keeps what was typed and sends nothing when something is wrong", async () => {
  expect((await send("  ")).ok).toBe(false);
  within.mockResolvedValueOnce(false);
  expect(await send("Hi")).toMatchObject({ ok: false, message: "Hi", error: expect.stringContaining("Wait a minute") });
  session.mockResolvedValueOnce(null);
  expect(await send("Hi")).toMatchObject({ ok: false, message: "Hi", error: expect.stringContaining("signed out") });
  vi.stubEnv("BASELINE_OWNER_EMAIL", "");
  expect((await send("Hi")).ok).toBe(false);
  expect(deliver).not.toHaveBeenCalled();
});

it("says so when the email fails, without logging the message", async () => {
  deliver.mockRejectedValueOnce(new Error("nope"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(await send("Private words")).toMatchObject({ ok: false, message: "Private words" });
  expect(JSON.stringify(log.mock.calls)).not.toContain("Private words");
  log.mockRestore();
});
