import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BANNED_PROMPT_WORDS, type CheckInPrompt as CheckInPromptData } from "@/lib/checkInPrompts";
import type { CheckInField } from "@/lib/checkInValues";
const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("./checkInActions", () => ({ submitCheckIn: vi.fn(async () => ({ ok: true, message: "Saved." })) }));
import { CheckInForm } from "./CheckInForm";

const base = { unit: null, goal: null, position: 0, systemKey: null, preset: null, promptMetrics: [], retired: false };
const fields: CheckInField[] = [
  { ...base, id: "e", label: "Energy", kind: "score", scoreLabels: ["Empty", "Low", "Okay", "Good", "Great"] },
  { ...base, id: "f", label: "Flare today", kind: "yes_no", scoreLabels: null },
  { ...base, id: "l", label: "Fluids", kind: "number", scoreLabels: null, unit: "L" },
  { ...base, id: "n", label: "Notes", kind: "notes", scoreLabels: null },
];
const hidden = (name: string) =>
  [...document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)].map((input) => input.value);

it("starts empty, shows each score's description and lets a choice be undone", async () => {
  render(<CheckInForm date="2026-11-26" owner="o" fields={fields} answers={{}} recentTags={["heat"]} />);
  const user = userEvent.setup();
  expect(hidden("field_e")).toEqual([""]);
  expect(hidden("field_f")).toEqual([""]);
  await user.click(screen.getByRole("radio", { name: "2: Low" }));
  expect(hidden("field_e")).toEqual(["2"]);
  expect(screen.getByText("Low")).toBeInTheDocument();
  await user.click(screen.getByRole("radio", { name: "2: Low" }));
  expect(hidden("field_e")).toEqual([""]);
  await user.click(screen.getByRole("radio", { name: "No" }));
  expect(hidden("field_f")).toEqual(["no"]);
  expect(screen.getByText("L")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Save check-in" })).toBeInTheDocument();
  expect(screen.queryByText("Clear this day")).not.toBeInTheDocument();
});

it("shows four faces with the approximate amount under each", async () => {
  const salt: CheckInField = {
    ...base,
    id: "s",
    label: "Salt",
    kind: "faces",
    scoreLabels: ["About 10 mg to 1 g", "About 1 to 3 g", "About 3 to 6 g", "About 6 to 10 g"],
  };
  render(<CheckInForm date="2026-11-26" owner="o" fields={[salt]} answers={{ s: { kind: "faces", score: 2 } }} recentTags={[]} />);
  const user = userEvent.setup();
  const faces = screen.getAllByRole("radio");
  expect(faces.map((face) => face.textContent)).toEqual([
    "😞About 10 mg to 1 g",
    "😐About 1 to 3 g",
    "🙂About 3 to 6 g",
    "😃About 6 to 10 g",
  ]);
  expect(screen.getByRole("radio", { name: "About 1 to 3 g" })).toHaveAttribute("aria-checked", "true");
  expect(hidden("field_s")).toEqual(["2"]);
  await user.click(screen.getByRole("radio", { name: "About 6 to 10 g" }));
  expect(hidden("field_s")).toEqual(["4"]);
  await user.click(screen.getByRole("radio", { name: "About 6 to 10 g" }));
  expect(hidden("field_s")).toEqual([""]);
});

it("shows the owner's own daily goal, whatever they answer", () => {
  const water: CheckInField = { ...base, id: "w", label: "Water", kind: "number", scoreLabels: null, unit: "oz", goal: 64 };
  render(<CheckInForm date="2026-11-26" owner="o" fields={[water]} answers={{ w: { kind: "number", number: 80 } }} recentTags={[]} />);
  expect(screen.getByText("Your daily goal: 64 oz")).toBeInTheDocument();
});

it("takes a fluid amount as a range or an exact number, and the number wins", async () => {
  const water: CheckInField = { ...base, id: "w", label: "Water", kind: "number", scoreLabels: null, unit: "oz" };
  render(<CheckInForm date="2026-11-26" owner="o" fields={[water]} answers={{ w: { kind: "range", range: 1 } }} recentTags={[]} />);
  const user = userEvent.setup();
  const box = screen.getByLabelText("Water, exact amount in oz");
  const lit = () => screen.getAllByRole("radio").filter((r) => r.getAttribute("aria-checked") === "true").map((r) => r.textContent);
  expect(lit()).toEqual(["Under 32 oz"]);
  expect(screen.queryByText("😃")).toBeNull();
  expect(screen.queryByText(/daily goal/)).toBeNull();
  expect([hidden("field_w"), hidden("range_w")]).toEqual([[""], ["1"]]);

  await user.type(box, "40");
  expect(lit()).toEqual(["32 to 64 oz"]);
  expect([hidden("field_w"), hidden("range_w")]).toEqual([["40"], [""]]);

  // Tapping the lit range keeps the number; a different one replaces it.
  await user.click(screen.getByRole("radio", { name: "32 to 64 oz" }));
  expect(hidden("field_w")).toEqual(["40"]);
  await user.click(screen.getByRole("radio", { name: "96 oz or more" }));
  expect(lit()).toEqual(["96 oz or more"]);
  expect([hidden("field_w"), hidden("range_w")]).toEqual([[""], ["4"]]);
  await user.click(screen.getByRole("radio", { name: "96 oz or more" }));
  expect(lit()).toEqual([]);

  // Emptying the box leaves the question unanswered.
  await user.type(box, "70");
  await user.clear(box);
  expect(lit()).toEqual([]);
  expect([hidden("field_w"), hidden("range_w")]).toEqual([[""], [""]]);
});

it("adds, reuses and removes tags", async () => {
  render(<CheckInForm date="2026-11-26" owner="o" fields={fields} answers={{}} recentTags={["heat"]} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "heat" }));
  await user.type(screen.getByLabelText("New tag"), "travel{Enter}");
  expect(hidden("tag_n")).toEqual(["heat", "travel"]);
  await user.click(screen.getByRole("button", { name: "heat" }));
  expect(hidden("tag_n")).toEqual(["travel"]);
});

it("shows saved answers and offers to clear the day", () => {
  render(
    <CheckInForm
      date="2026-11-26"
      owner="o"
      fields={fields}
      revision="r1"
      answers={{
        e: { kind: "score", score: 4 },
        f: { kind: "yes_no", yesNo: true },
        l: { kind: "number", number: 2.5 },
        n: { kind: "notes", tags: ["heat"], note: "Hot day" },
      }}
      recentTags={[]}
    />,
  );
  expect(screen.getByRole("radio", { name: "4: Good" })).toHaveAttribute("aria-checked", "true");
  expect(hidden("field_f")).toEqual(["yes"]);
  expect(screen.getByDisplayValue("2.5")).toBeInTheDocument();
  expect(screen.getByDisplayValue("Hot day")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
  expect(screen.getByText("Clear this day")).toBeInTheDocument();
});

describe("metric questions", () => {
  const prompt = (over: Partial<CheckInPromptData> = {}): CheckInPromptData => ({
    metric: "hrv",
    direction: "below",
    fieldId: "e",
    text: "HRV is lower than usual (38 ms, usual 45 to 62). Is your energy lower than usual today?",
    value: 38,
    low: 45,
    high: 62,
    daysUsed: 26,
    history: [
      { date: "2026-11-24", value: 50 },
      { date: "2026-11-25", value: 55 },
      { date: "2026-11-26", value: 38 },
    ],
    ...over,
  });

  beforeEach(() => localStorage.clear());

  it("shows the question above its field and never fills in an answer", async () => {
    render(<CheckInForm date="2026-11-26" owner="o" fields={fields} answers={{}} recentTags={[]} prompts={[prompt()]} />);
    const note = screen.getByRole("note", { name: "Question about HRV" });
    expect(note).toHaveTextContent("Is your energy lower than usual today?");
    // It sits directly before the Energy field.
    expect(note.nextElementSibling).toHaveAttribute("id", "field-e");
    expect(hidden("field_e")).toEqual([""]);
    await userEvent.setup().click(screen.getByRole("button", { name: "Why?" }));
    expect(screen.getByText(/Your HRV for this day was 38 ms\. Your usual range is 45 ms to 62 ms/)).toHaveTextContent(
      "on 26 of the previous 28 days",
    );
    expect(screen.getByRole("img", { name: /HRV over 3 days/ })).toBeInTheDocument();
    expect(hidden("field_e")).toEqual([""]);
  });

  it("goes away when the field is answered, and comes back if the answer is undone", async () => {
    render(<CheckInForm date="2026-11-26" owner="o" fields={fields} answers={{}} recentTags={[]} prompts={[prompt()]} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: "2: Low" }));
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "2: Low" }));
    expect(screen.getByRole("note")).toBeInTheDocument();
  });

  it("stays dismissed for that day", async () => {
    const { unmount } = render(
      <CheckInForm date="2026-11-26" owner="o" fields={fields} answers={{}} recentTags={[]} prompts={[prompt()]} />,
    );
    await userEvent.setup().click(screen.getByRole("button", { name: "Dismiss the HRV question" }));
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    unmount();
    render(<CheckInForm date="2026-11-26" owner="o" fields={fields} answers={{}} recentTags={[]} prompts={[prompt()]} />);
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    cleanup();
    render(<CheckInForm date="2026-11-27" owner="o" fields={fields} answers={{}} recentTags={[]} prompts={[prompt()]} />);
    expect(screen.getByRole("note")).toBeInTheDocument();
  });

  it("isn't shown for a field that already has a saved answer", () => {
    render(
      <CheckInForm
        date="2026-11-26"
        owner="o"
        fields={fields}
        answers={{ e: { kind: "score", score: 3 } }}
        revision="r"
        recentTags={[]}
        prompts={[prompt()]}
      />,
    );
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });

  it("uses no advice, alarm or condition words in the explanation either", async () => {
    render(<CheckInForm date="2026-11-26" owner="o" fields={fields} answers={{}} recentTags={[]} prompts={[prompt()]} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Why?" }));
    const text = screen.getByRole("note").textContent ?? "";
    for (const word of BANNED_PROMPT_WORDS) expect(new RegExp(`\\b${word}`, "i").test(text), word).toBe(false);
  });
});

describe("coming back after the questions changed somewhere else", () => {
  const settings = (next: CheckInField[]) =>
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ fields: next }))));
  const comeBack = async () => {
    window.dispatchEvent(new Event("focus"));
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  const show = () => render(<CheckInForm date="2026-11-26" owner="o" fields={fields} answers={{}} recentTags={[]} />);
  beforeEach(() => refresh.mockClear());
  afterEach(() => vi.unstubAllGlobals());

  it("loads the page again when a question was hidden or a unit changed", async () => {
    settings(fields.filter((f) => f.id !== "f").map((f) => (f.id === "l" ? { ...f, unit: "oz" } : f)));
    show();
    await comeBack();
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("leaves the page alone when nothing changed", async () => {
    settings(fields);
    show();
    await comeBack();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("keeps answers that aren't saved yet", async () => {
    settings([]);
    show();
    await userEvent.click(screen.getByRole("radio", { name: "2: Low" }));
    window.dispatchEvent(new Event("focus"));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(fetch).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });
});
