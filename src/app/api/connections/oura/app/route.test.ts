import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ session: vi.fn(), exchangeCode: vi.fn(), connectOura: vi.fn(), configured: vi.fn() }));
vi.mock("@/lib/auth-session", () => ({ getRequestSession: m.session }));
vi.mock("@/lib/usageCounts", () => ({ countUseSoon: vi.fn() }));
vi.mock("@/lib/deviceSync/sync", () => ({ connectOura: m.connectOura }));
vi.mock("@/lib/deviceSync/oura", async (original) => ({
  ...(await original<object>()),
  ouraConfigured: m.configured,
  exchangeCode: m.exchangeCode,
}));
import { NextRequest } from "next/server";
import { SyncError } from "@/lib/deviceSync/providers";
import { GET as callback } from "../callback/route";
import { GET as startOnWebsite } from "../start/route";
import { POST, PUT } from "./route";

const request = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/connections/oura/app", {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const signIn = (id: string) => m.session.mockResolvedValue({ user: { id } });
/** What Oura sends to the callback, and where that sends the phone. */
const answer = async (query: Record<string, string>) =>
  callback(new NextRequest(`http://localhost/api/connections/oura/callback?${new URLSearchParams(query)}`));

async function start() {
  const { url, flow } = await (await POST(request("POST"))).json();
  return { flow: flow as string, state: new URL(url).searchParams.get("state")! };
}

beforeEach(() => {
  vi.stubEnv("DEVICE_SYNC_KEY", Buffer.alloc(32, 1).toString("base64"));
  vi.stubEnv("OURA_CLIENT_ID", "client");
  vi.stubEnv("OURA_CLIENT_SECRET", "secret");
  for (const fn of Object.values(m)) fn.mockReset();
  signIn("owner-1");
  m.configured.mockReturnValue(true);
  m.exchangeCode.mockResolvedValue("tokens");
});

it("connects through Oura's page and back into the app", async () => {
  const { flow, state } = await start();
  // The log-in window isn't signed in to Baseline+.
  m.session.mockResolvedValue(null);
  const back = await answer({ state, code: "abc" });
  expect(back.status).toBe(302);
  const location = new URL(back.headers.get("Location")!);
  expect(location.href).toMatch(/^baselineplus:\/\/settings\/connections\?/);
  expect(m.exchangeCode).not.toHaveBeenCalled();

  signIn("owner-1");
  const saved = await PUT(request("PUT", { flow, ...Object.fromEntries(location.searchParams) }));
  expect(saved.status).toBe(200);
  expect(m.exchangeCode).toHaveBeenCalledWith("abc", expect.stringMatching(/\/api\/connections\/oura\/callback$/), expect.any(String));
  expect(m.connectOura).toHaveBeenCalledWith("owner-1", "tokens");
});

it("tells the app when the person said no", async () => {
  const { state } = await start();
  const back = await answer({ state, error: "access_denied" });
  expect(back.headers.get("Location")).toBe("baselineplus://settings/connections?problem=cancelled");
});

it("keeps the website's own answers on the website", async () => {
  const back = await answer({ state: "abc", code: "abc" });
  expect(back.headers.get("Location")).toMatch(/\/home\/settings\/connections\?problem=expired$/);
});

it("goes back to account setup when it started there", async () => {
  const started = await startOnWebsite(new Request("http://localhost/api/connections/oura/start?from=setup"));
  const state = new URL(started.headers.get("Location")!).searchParams.get("state")!;
  const back = await answer({ state, error: "access_denied" });
  expect(back.headers.get("Location")).toMatch(/\/welcome\/connect\?problem=expired$/);
});

it("refuses an answer from another account or another flow", async () => {
  const first = await start();
  const second = await start();
  expect((await PUT(request("PUT", { flow: first.flow, state: second.state, code: "abc" }))).status).toBe(400);
  signIn("owner-2");
  expect((await PUT(request("PUT", { ...first, code: "abc" }))).status).toBe(400);
  expect((await PUT(request("PUT", { ...first }))).status).toBe(400);
  expect(m.connectOura).not.toHaveBeenCalled();
});

it("refuses signed-out and cross-site requests, and a site without Oura", async () => {
  const flow = await start();
  for (const send of [() => POST(request("POST")), () => PUT(request("PUT", { ...flow, code: "abc" }))]) {
    m.session.mockResolvedValueOnce(null);
    expect((await send()).status).toBe(401);
  }
  expect((await POST(request("POST", undefined, { "Sec-Fetch-Site": "cross-site" }))).status).toBe(403);
  expect((await PUT(request("PUT", { ...flow, code: "abc" }, { "Sec-Fetch-Site": "cross-site" }))).status).toBe(403);
  m.configured.mockReturnValue(false);
  expect((await POST(request("POST"))).status).toBe(409);
  expect(m.connectOura).not.toHaveBeenCalled();
});

it("says so when Oura turns the code down", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const flow = await start();
  m.exchangeCode.mockRejectedValueOnce(new SyncError("reauthorize"));
  const failed = await PUT(request("PUT", { ...flow, code: "abc" }));
  expect(failed.status).toBe(502);
  expect((await failed.json()).error).toMatch(/couldn't be connected/);
  log.mockRestore();
});
