import { render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { CheckInField } from "@/lib/checkInValues";

vi.mock("./checkInSettingsActions", () => ({ manageCheckIn: vi.fn() }));
const { CheckInSettings } = await import("./CheckInSettings");

const field = (label: string, position: number, extra: Partial<CheckInField> = {}): CheckInField => ({
  id: `f-${position}`,
  label,
  kind: "score",
  scoreLabels: null,
  unit: null,
  position,
  systemKey: null,
  preset: null,
  promptMetrics: [],
  retired: false,
  ...extra,
});

it("offers each starter set with only the fields the owner doesn't have yet", () => {
  const fields = [
    field("Energy", 0, { systemKey: "energy" }),
    field("Brain fog", 1),
    field("Flare today", 2, { kind: "yes_no" }),
    field("Notes", 3, { kind: "notes", systemKey: "notes" }),
  ];
  render(<CheckInSettings owner="u1" time="evening" fluidUnit="L" fields={fields} />);
  expect(screen.getByText("Starter sets (11)")).toBeInTheDocument();
  const fibro = screen.getByRole("button", { name: "Add Fibromyalgia starter set" }).closest("form")!;
  expect(within(fibro).getByText("Adds Widespread pain, Stiffness, Restful sleep, Meds taken.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Add Everyday training starter set" })).toBeInTheDocument();
});

it("hides a set once every one of its fields is on the form", () => {
  const labels = ["Breathlessness", "Cough or wheeze", "Reliever puffs", "Preventer taken"];
  render(
    <CheckInSettings owner="u1" time="evening" fluidUnit="L" fields={labels.map((label, i) => field(label, i))} />,
  );
  expect(screen.getByText("Starter sets (10)")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Add Asthma and breathing starter set" })).toBeNull();
});
