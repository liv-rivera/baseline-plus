import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CheckInField } from "@/lib/checkInValues";
import { localToday } from "@/lib/localDate";
import { QuickCheckIn } from "./QuickCheckIn";

const base = { unit: null, goal: null, position: 0, systemKey: null, preset: null, promptMetrics: [], retired: false, scoreLabels: null };
const labels = ["None", "Mild", "Some", "Strong", "Severe"];
const fields: CheckInField[] = [
  { ...base, id: "e", label: "Energy", kind: "score", scoreLabels: labels },
  { ...base, id: "c", label: "Caffeine", kind: "number", unit: "cups" },
  { ...base, id: "d", label: "Dizziness", kind: "score", scoreLabels: labels },
  { ...base, id: "f", label: "Flare today", kind: "yes_no" },
  { ...base, id: "b", label: "Brain fog", kind: "score", scoreLabels: labels },
  { ...base, id: "w", label: "Fluids", kind: "number", unit: "L" },
  { ...base, id: "n", label: "Notes", kind: "notes" },
];
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset().mockImplementation(async (url: string, init?: RequestInit) => {
    if (init?.method === "PUT") return json({ revision: "r1" }, 201);
    return url.endsWith("/settings") ? json({ fields }) : json({ checkIn: null, prompts: [] });
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

it("asks the first three tappable questions and keeps the rest under More", async () => {
  render(<QuickCheckIn />);
  const energy = await screen.findByRole("radiogroup", { name: "Energy" });
  const more = screen.getByText(/More questions/).closest("details")!;
  expect(more).not.toContainElement(energy);
  expect(more).not.toContainElement(screen.getByRole("radiogroup", { name: "Flare today" }));
  expect(more).toContainElement(screen.getByLabelText(/Caffeine/));
  expect(within(more).getByText("Brain fog")).toBeInTheDocument();
  expect(screen.queryByText("Notes")).toBeNull();
  expect(screen.getByRole("link", { name: "Add a note or tags" })).toHaveAttribute("href", `/home/journal?date=${localToday()}#check-in`);
});

it("saves a tap for today straight away", async () => {
  const onSaved = vi.fn();
  render(<QuickCheckIn onSaved={onSaved} />);
  const energy = await screen.findByRole("radiogroup", { name: "Energy" });
  await userEvent.click(within(energy).getByRole("radio", { name: "4: Strong" }));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Saved"));
  const [url, init] = fetchMock.mock.calls.at(-1)!;
  expect(url).toBe(`/api/check-ins/${localToday()}`);
  expect(JSON.parse(init.body)).toEqual({ answers: { e: 4 } });
  expect(onSaved).toHaveBeenCalledOnce();
});

it("saves a tapped fluid range, then the exact number typed over it", async () => {
  const load = fetchMock.getMockImplementation()!;
  const water = { ...base, id: "w", label: "Water", kind: "number", unit: "oz" };
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => (url.endsWith("/settings") ? json({ fields: [water] }) : load(url, init)));
  render(<QuickCheckIn />);
  const ranges = await screen.findByRole("radiogroup", { name: "Water" });
  const lastSaved = () => JSON.parse(fetchMock.mock.calls.at(-1)![1].body).answers;
  await userEvent.click(within(ranges).getByRole("radio", { name: "64 to 96 oz" }));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Saved"));
  expect(lastSaved()).toEqual({ w: { range: 3 } });
  await userEvent.type(screen.getByLabelText("Water, exact amount in oz"), "40{Enter}");
  expect(within(ranges).getByRole("radio", { name: "32 to 64 oz" })).toHaveAttribute("aria-checked", "true");
  await waitFor(() => expect(lastSaved()).toEqual({ w: { number: "40", unit: "oz" } }));
});

it("points to the journal when the questions can't load", async () => {
  fetchMock.mockImplementation(async () => json({}, 503));
  render(<QuickCheckIn />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load your questions.");
});

it("hides for the rest of the day and can be brought back", async () => {
  const first = render(<QuickCheckIn />);
  await userEvent.click(await screen.findByRole("button", { name: "Hide for today" }));
  expect(screen.queryByRole("heading", { name: "How was today?" })).toBeNull();
  expect(screen.getByRole("button", { name: "Show today’s check-in" })).toHaveFocus();
  first.unmount();

  render(<QuickCheckIn />);
  expect(screen.queryByRole("heading", { name: "How was today?" })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Show today’s check-in" }));
  expect(screen.getByRole("heading", { name: "How was today?" })).toBeInTheDocument();
  expect(await screen.findByRole("radiogroup", { name: "Energy" })).toBeInTheDocument();
  expect(localStorage).toHaveLength(0);
});

it("is back the day after it was hidden", async () => {
  localStorage.setItem("quick-check-in-hidden", "2026-01-01");
  render(<QuickCheckIn />);
  expect(await screen.findByRole("heading", { name: "How was today?" })).toBeInTheDocument();
});

it("comes back if an answer tapped just before hiding didn't save", async () => {
  let fail = () => {};
  const load = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation((url: string, init?: RequestInit) =>
    init?.method === "PUT" ? new Promise((resolve) => (fail = () => resolve(json({}, 500)))) : load(url, init),
  );
  render(<QuickCheckIn />);
  const energy = await screen.findByRole("radiogroup", { name: "Energy" });
  await userEvent.click(within(energy).getByRole("radio", { name: "4: Strong" }));
  await userEvent.click(screen.getByRole("button", { name: "Hide for today" }));
  fail();
  expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible();
});

describe("coming back after the questions changed somewhere else", () => {
  const changed = fields.filter((f) => f.id !== "f").map((f) => (f.id === "w" ? { ...f, unit: "oz" } : f));
  const serve = (saveStatus = 201) =>
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (init?.method === "PUT") return json(saveStatus === 201 ? { revision: "r1" } : { error: "A field changed." }, saveStatus);
      return url.endsWith("/settings") ? json({ fields: changed }) : json({ checkIn: null, prompts: [] });
    });

  it("shows the new unit and drops the hidden question", async () => {
    render(<QuickCheckIn />);
    await screen.findByRole("radiogroup", { name: "Flare today" });
    serve();
    window.dispatchEvent(new Event("focus"));
    await waitFor(() => expect(screen.queryByRole("radiogroup", { name: "Flare today" })).toBeNull());
    expect(screen.getByLabelText("Fluids, exact amount in oz")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "32 to 64 oz" })).toBeInTheDocument();
  });

  it("recovers from a tap on a question that was already hidden", async () => {
    render(<QuickCheckIn />);
    const flare = await screen.findByRole("radiogroup", { name: "Flare today" });
    serve(409);
    await userEvent.click(within(flare).getByRole("radio", { name: "Yes" }));
    await screen.findByRole("button", { name: "Try again" });
    window.dispatchEvent(new Event("focus"));
    await waitFor(() => expect(screen.queryByRole("radiogroup", { name: "Flare today" })).toBeNull());
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });
});

it("sends the unit on screen with an exact fluid amount", async () => {
  render(<QuickCheckIn />);
  await userEvent.type(await screen.findByLabelText("Fluids, exact amount in L"), "1.5{Enter}");
  await waitFor(() => expect(fetchMock.mock.calls.at(-1)![1]?.method).toBe("PUT"));
  expect(JSON.parse(fetchMock.mock.calls.at(-1)![1].body)).toEqual({ answers: { w: { number: "1.5", unit: "L" } } });
});
