import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
const { changeConnection } = vi.hoisted(() => ({ changeConnection: vi.fn(async () => ({ ok: true, message: "Synced." })) }));
vi.mock("./actions", () => ({ changeConnection }));
import { ConnectedDevices } from "./ConnectedDevices";

const props = { owner: "u", siteOwner: true, oura: null, garmin: null, ouraReady: true, garminReady: true, justConnected: false };

it("offers Oura to everyone and the Garmin key form to the site owner only", () => {
  const { unmount } = render(<ConnectedDevices {...props} />);
  expect(screen.getByRole("link", { name: "Connect Oura" })).toHaveAttribute("href", "/api/connections/oura/start");
  expect(screen.getByLabelText("Garmin key")).toBeInTheDocument();
  unmount();
  render(<ConnectedDevices {...props} siteOwner={false} />);
  expect(screen.queryByLabelText("Garmin key")).not.toBeInTheDocument();
});

it("explains a stopped connection and offers to connect again", () => {
  render(<ConnectedDevices {...props} oura={{ needsReconnect: true, lastSynced: "2 days ago", error: "reauthorize" }} />);
  expect(screen.getByText("Needs attention")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Connect again" })).toBeInTheDocument();
  expect(screen.getByText(/stopped accepting this connection/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Sync now" })).not.toBeInTheDocument();
});

it("syncs once by itself after coming back from Oura", async () => {
  render(<ConnectedDevices {...props} oura={{ needsReconnect: false, lastSynced: null, error: null }} justConnected />);
  expect(await screen.findByText("Synced.")).toBeInTheDocument();
  expect(changeConnection).toHaveBeenCalledTimes(1);
});
