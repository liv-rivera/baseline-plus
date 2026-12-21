import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ on: vi.fn(), off: vi.fn() }));
vi.mock("./reminderActions", () => ({ turnOnReminder: actions.on, turnOffReminder: actions.off }));
const { ReminderSettings } = await import("./ReminderSettings");

const json = { endpoint: "https://web.push.apple.com/abc", keys: { p256dh: "p", auth: "a" } };
const browserSubscription = { endpoint: json.endpoint, toJSON: () => json, unsubscribe: vi.fn() };

function browser({ permission = "granted", existing = null as unknown } = {}) {
  const registration = {
    pushManager: { getSubscription: async () => existing, subscribe: vi.fn().mockResolvedValue(browserSubscription) },
  };
  vi.stubGlobal("PushManager", class {});
  vi.stubGlobal("Notification", { requestPermission: vi.fn().mockResolvedValue(permission) });
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { register: vi.fn().mockResolvedValue(registration), ready: Promise.resolve(registration) },
  });
  return registration;
}

beforeEach(() => {
  actions.on.mockReset().mockResolvedValue({ ok: true, message: "Reminders are on." });
  actions.off.mockReset().mockResolvedValue({ ok: true, message: "Reminders are off on this device." });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "serviceWorker");
});

it("turns the reminder on at the chosen hour", async () => {
  const { pushManager } = browser();
  render(<ReminderSettings owner="u1" publicKey="AQID" hour={null} time="evening" />);
  const user = userEvent.setup();
  await user.selectOptions(await screen.findByRole("combobox"), "9 PM");
  await user.click(screen.getByRole("button", { name: "Turn on for this device" }));
  expect(await screen.findByText("Reminders are on.")).toBeVisible();
  expect(pushManager.subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: new Uint8Array([1, 2, 3]) });
  expect(actions.on).toHaveBeenCalledWith("u1", expect.objectContaining({ subscription: json, hour: 21, first: true }));
});

it("says what to do when notifications are blocked, and saves nothing", async () => {
  browser({ permission: "denied" });
  render(<ReminderSettings owner="u1" publicKey="AQID" hour={null} time="morning" />);
  await userEvent.click(await screen.findByRole("button", { name: "Turn on for this device" }));
  expect(await screen.findByText(/Notifications are blocked/)).toBeVisible();
  expect(actions.on).not.toHaveBeenCalled();
});

it("turns it off on this device", async () => {
  browser({ existing: browserSubscription });
  render(<ReminderSettings owner="u1" publicKey="AQID" hour={20} time="evening" />);
  await userEvent.click(await screen.findByRole("button", { name: "Turn off" }));
  expect(actions.off).toHaveBeenCalledWith("u1", json.endpoint);
  expect(await screen.findByRole("button", { name: "Turn on for this device" })).toBeVisible();
  expect(browserSubscription.unsubscribe).toHaveBeenCalled();
});

it("tells iPhone users to add the site to their Home Screen first", async () => {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)");
  render(<ReminderSettings owner="u1" publicKey="AQID" hour={null} time="evening" />);
  expect(await screen.findByText("Add to Home Screen")).toBeVisible();
  expect(screen.queryByRole("button")).toBeNull();
});
