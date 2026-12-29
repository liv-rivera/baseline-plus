import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
const { finishWelcome, skipWelcome } = vi.hoisted(() => ({ finishWelcome: vi.fn(), skipWelcome: vi.fn() }));
vi.mock("./actions", () => ({ finishWelcome, skipWelcome }));
import { NO_ANSWERS } from "@/lib/aboutYou";
import { WelcomeForm } from "./WelcomeForm";

beforeEach(() => {
  window.scrollTo = vi.fn();
  finishWelcome.mockReset().mockResolvedValue({ ok: false, message: "Could not save. Please try again." });
  skipWelcome.mockReset().mockResolvedValue({ ok: true, message: "" });
  render(<WelcomeForm owner="owner-1" answers={NO_ANSWERS} time="evening" />);
});

const next = () => userEvent.click(screen.getByRole("button", { name: "Continue" }));

it("suggests check-in questions for the chosen conditions and keeps answers if saving fails", async () => {
  await userEvent.type(screen.getByLabelText(/What year were you born/), "1994");
  await userEvent.click(screen.getByRole("checkbox", { name: "POTS" }));
  await next();
  expect(screen.getByRole("heading", { name: "Your fitness" })).toHaveFocus();
  await userEvent.click(screen.getByRole("checkbox", { name: "Yoga" }));
  await next();
  expect(screen.getByRole("checkbox", { name: /^POTS/ })).toBeChecked();
  expect(screen.getByRole("checkbox", { name: /^Everyday training/ })).not.toBeChecked();
  expect(screen.queryByRole("checkbox", { name: /^Migraine/ })).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: "Continue" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Could not save"));
  const sent: FormData = finishWelcome.mock.calls[0][1];
  expect(sent.get("birthYear")).toBe("1994");
  expect(sent.getAll("conditions")).toEqual(["pots"]);
  expect(sent.getAll("activities")).toEqual(["yoga"]);
  expect(sent.getAll("starterSets")).toEqual(["pots"]);
  expect(sent.get("checkInTime")).toBe("evening");

  await userEvent.click(screen.getByRole("button", { name: "Back" }));
  await userEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByLabelText(/What year were you born/)).toHaveValue("1994");
});

it("stays on the first step when the birth year can't be right", async () => {
  await userEvent.type(screen.getByLabelText(/What year were you born/), "94");
  await next();
  expect(screen.getByRole("alert")).toHaveTextContent("four digits");
  expect(screen.getByRole("heading", { name: "About you" })).toBeInTheDocument();
});

it("can be skipped without answering anything", async () => {
  await userEvent.click(screen.getByRole("button", { name: "Skip for now" }));
  await waitFor(() => expect(skipWelcome).toHaveBeenCalled());
  expect(finishWelcome).not.toHaveBeenCalled();
});
