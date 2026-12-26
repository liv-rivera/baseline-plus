import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { OuraImport } from "./OuraImport";

afterEach(() => vi.unstubAllGlobals());

const oura = { provider: "oura", needsReconnect: false, lastSyncedAt: "2026-12-26T01:00:00Z", problem: null };
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
function setup(...answers: Response[]) {
  const fetchMock = vi.fn();
  for (const next of answers) fetchMock.mockResolvedValueOnce(next);
  vi.stubGlobal("fetch", fetchMock);
  const onImported = vi.fn();
  render(<OuraImport onImported={onImported}><p>File import</p></OuraImport>);
  return { fetchMock, onImported };
}

it("leads with connecting and keeps the file import underneath", async () => {
  setup(answer({ connections: [], ouraAvailable: true }));
  expect(await screen.findByRole("link", { name: "Connect Oura" })).toHaveAttribute("href", "/api/connections/oura/start");
  expect(screen.getByText("File import").closest("details")).not.toHaveAttribute("open");
});

it.each([
  ["Oura isn't set up", () => answer({ connections: [], ouraAvailable: false })],
  ["the connections can't be read", () => answer({ error: "no" }, 503)],
])("shows only the file import when %s", async (_, response) => {
  setup(response());
  expect((await screen.findByText("File import")).closest("details")).toBeNull();
  expect(screen.queryByRole("link", { name: "Connect Oura" })).not.toBeInTheDocument();
});

it("syncs a connected ring and reloads the saved days", async () => {
  const { fetchMock, onImported } = setup(
    answer({ connections: [oura], ouraAvailable: true }),
    answer({ ok: true, message: "Synced. 2 days were added or updated." }),
    answer({ connections: [oura], ouraAvailable: true }),
  );
  await userEvent.click(await screen.findByRole("button", { name: "Sync now" }));
  expect(await screen.findByText(/2 days were added/)).toBeInTheDocument();
  expect(fetchMock.mock.calls[1]).toEqual(["/api/connections/oura", { method: "POST" }]);
  expect(onImported).toHaveBeenCalled();
});

it("offers to connect again when Oura stopped accepting it", async () => {
  setup(answer({ connections: [{ ...oura, needsReconnect: true, problem: "Oura stopped accepting this connection." }], ouraAvailable: true }));
  expect(await screen.findByRole("link", { name: "Connect Oura again" })).toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent("stopped accepting");
});
