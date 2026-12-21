import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
const { client, refresh } = vi.hoisted(() => ({ client: { updateUser: vi.fn() }, refresh: vi.fn() }));
vi.mock("@/lib/auth-client", () => ({ authClient: client }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
import { ProfileForm } from "./ProfileForm";

beforeEach(() => vi.clearAllMocks());
const props = { name: "Liv", email: "fixture@example.test", verified: true, memberSince: "28 November 2026" };

it("shows the email, its status and the join date", () => {
  render(<ProfileForm {...props} />);
  expect(screen.getByText("fixture@example.test")).toBeInTheDocument();
  expect(screen.getByText("Verified")).toBeInTheDocument();
  expect(screen.getByText("28 November 2026")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
});

it("saves a trimmed name", async () => {
  client.updateUser.mockResolvedValue({});
  render(<ProfileForm {...props} />);
  const user = userEvent.setup();
  await user.clear(screen.getByLabelText("Name"));
  await user.type(screen.getByLabelText("Name"), "  Olivia ");
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(client.updateUser).toHaveBeenCalledWith({ name: "Olivia" });
  expect(refresh).toHaveBeenCalled();
  expect(screen.getByText("Name saved.")).toHaveAttribute("role", "status");
});

it("says so when saving fails", async () => {
  client.updateUser.mockResolvedValue({ error: {} });
  render(<ProfileForm {...props} />);
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Name"), "x");
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(screen.getByText(/Could not save your name/)).toHaveAttribute("role", "status");
});
