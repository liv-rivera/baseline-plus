import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  save: vi.fn(),
  skip: vi.fn(),
  preset: vi.fn(),
  time: vi.fn(),
  redirect: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/auth-session", () => ({ getRequestSession: mocks.session }));
vi.mock("@/lib/aboutYouRepository", () => ({ saveAboutYou: mocks.save, skipAboutYou: mocks.skip }));
vi.mock("@/lib/checkIns", () => ({ applyCheckInPreset: mocks.preset, setCheckInTime: mocks.time }));
import { finishWelcome, skipWelcome, updateAboutYou } from "./actions";

const start = { ok: false, message: "" };
function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries({ owner: "owner-1", ...values })) data.append(name, value);
  return data;
}
beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset());
  mocks.session.mockResolvedValue({ user: { id: "owner-1" } });
});

it("refuses answers for a different or signed-out account", async () => {
  for (const action of [finishWelcome, skipWelcome, updateAboutYou])
    expect(await action(start, form({ owner: "other" }))).toMatchObject({ ok: false, message: /Sign in again/ });
  expect(mocks.save).not.toHaveBeenCalled();
  expect(mocks.skip).not.toHaveBeenCalled();
});

it("saves the answers, sets up the check-in and goes on to connecting devices", async () => {
  await finishWelcome(start, form({ birthYear: "1994", conditions: "pots", starterSets: "pots", checkInTime: "morning" }));
  expect(mocks.time).toHaveBeenCalledWith("owner-1", "morning");
  expect(mocks.preset).toHaveBeenCalledWith("owner-1", "pots");
  expect(mocks.save).toHaveBeenCalledWith("owner-1", expect.objectContaining({ birthYear: 1994, conditions: ["pots"] }));
  expect(mocks.redirect).toHaveBeenCalledWith("/welcome/connect");
});

it("changes nothing when an answer isn't valid", async () => {
  expect(await finishWelcome(start, form({ starterSets: "nope" }))).toMatchObject({ ok: false });
  expect(await finishWelcome(start, form({ birthYear: "12" }))).toMatchObject({ ok: false });
  expect(mocks.preset).not.toHaveBeenCalled();
  expect(mocks.save).not.toHaveBeenCalled();
});

it("leaves the check-in alone when answers change in Settings, and never logs them", async () => {
  expect(await updateAboutYou(start, form({ conditions: "pots" }))).toEqual({ ok: true, message: "Saved." });
  expect(mocks.preset).not.toHaveBeenCalled();
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.save.mockRejectedValue(new Error("pots"));
  expect(await updateAboutYou(start, form({ conditions: "pots" }))).toMatchObject({ ok: false });
  expect(log.mock.calls.flat().join()).not.toContain("pots");
  log.mockRestore();
});
